import net from 'node:net';
import crypto from 'node:crypto';
import { Codec } from '../src/protocol/codec.js';
import { connectSuccess, PROUD_NET_VERSION, SERVER_VERSION } from '../src/protocol/handshake.js';
import { ProudCrypt } from '../src/protocol/crypt.js';
import { proudString } from '../src/protocol/auth.js';

const host = process.env.HOST || '127.0.0.1';
const port = Number(process.env.AUTH_PORT || 28002);
const codec = new Codec();
const version = Buffer.alloc(4); version.writeUInt32LE(PROUD_NET_VERSION);
const request = Buffer.concat([Buffer.from([1, 0]), SERVER_VERSION, version]);

const socket = net.createConnection({ host, port });
let buffer = Buffer.alloc(0);
let sawHint = false;
let sawSuccess = false;
let sawKeyAck = false;
let sawAuthAck = false;
let sawServerList = false;
let crypt;
let hintPayload;
function findPublicKey(payload) {
  for (let i = 8; i < payload.length - 16; i++) {
    if (payload[i] !== 0x30) continue;
    try { return crypto.createPublicKey({ key: payload.subarray(i), type: 'pkcs1', format: 'der' }); } catch { /* keep scanning */ }
  }
  throw new Error('handshake_smoke_no_public_key');
}
const timer = setTimeout(() => { socket.destroy(); throw new Error('handshake_smoke_timeout'); }, 4000);
function sendUser(opcode, payload = Buffer.alloc(0)) {
  const message = Buffer.alloc(2 + payload.length); message.writeUInt16LE(opcode); payload.copy(message, 2);
  const encrypted = crypt.encrypt(Buffer.concat([Buffer.from([1]), message]), true);
  const width = encrypted.length < 128 ? 1 : encrypted.length < 32768 ? 2 : 4;
  const length = Buffer.alloc(1 + width); length[0] = width;
  if (width === 1) length[1] = encrypted.length; else if (width === 2) length.writeUInt16LE(encrypted.length, 1); else length.writeUInt32LE(encrypted.length, 1);
  socket.write(codec.encode(36, Buffer.concat([Buffer.from([1]), length, encrypted]), true));
}

socket.on('data', data => {
  buffer = Buffer.concat([buffer, data]);
  const decoded = codec.decode(buffer); buffer = decoded.remainder;
  for (const frame of decoded.frames) {
    if (frame.core && frame.opcode === 4 && !sawHint) {
      sawHint = true;
      hintPayload = frame.payload;
      socket.write(codec.encode(7, request, true));
    }
    if (frame.core && frame.opcode === 10 && !sawSuccess) {
      sawSuccess = true;
      const key = crypto.randomBytes(16);
      crypt = new ProudCrypt(key);
      const encryptedKey = crypto.publicEncrypt({ key: findPublicKey(hintPayload), padding: crypto.constants.RSA_PKCS1_OAEP_PADDING, oaepHash: 'sha1' }, key);
      socket.write(codec.encode(5, Buffer.concat([Buffer.from([1, encryptedKey.length]), encryptedKey]), true));
    }
    if (frame.core && frame.opcode === 6 && !sawKeyAck) {
      sawKeyAck = true;
      const username = process.env.SMOKE_USER || 'HTDBarsi';
      const password = process.env.SMOKE_PASSWORD || '19780822Bb';
      const fields = [username, password, '', ''];
      const ints = Buffer.alloc(12);
      const auth = Buffer.concat([...fields.map(proudString), ints, proudString('')]);
      sendUser(5002, auth);
    }
    if (frame.core && frame.opcode === 36 && crypt && sawKeyAck) {
      const state = { p: 1 }; const width = frame.payload[state.p++]; let n; if (width === 1) n = frame.payload[state.p++]; else if (width === 2) { n = frame.payload.readUInt16LE(state.p); state.p += 2; } else { n = frame.payload.readUInt32LE(state.p); state.p += 4; }
      const inner = crypt.decrypt(frame.payload.subarray(state.p, state.p + n), true);
      if (inner[0] !== 1) throw new Error('handshake_smoke_missing_rmi_wrapper');
      const opcode = inner.readUInt16LE(1);
      if (opcode === 5102 && !sawAuthAck) { sawAuthAck = true; sendUser(5003); }
      if (opcode === 5103 && !sawServerList) { sawServerList = true; clearTimeout(timer); socket.end(); console.log(JSON.stringify({ ok: true, hint: sawHint, success: sawSuccess, keyAck: sawKeyAck, authAck: sawAuthAck, serverList: sawServerList })); }
    }
    if (frame.core && frame.opcode === 10) {
      // The RSA key is extracted from the connection-hint frame and used for
      // the next session-key request by the branch above.
    }
  }
});
socket.on('error', error => { clearTimeout(timer); throw error; });
socket.on('close', () => { if (!sawSuccess) process.exitCode = 1; });
