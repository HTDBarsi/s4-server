import { EventEmitter } from 'node:events';

// NetspherePirates ProudFrameEncoder/Decoder port.
// Frame: uint16 little-endian NetMagic (0x5713), scalar byte width (1/2/4),
// scalar payload length, then the message payload.
export class Codec {
  static MAGIC = 0x5713;
  static USER_OPCODES = new Set([10001, 10002, 11001, 11002]);
  encode(opcode, payload = Buffer.alloc(0), core = true) {
    const body = Buffer.isBuffer(payload) ? payload : Buffer.from(payload);
    const message = Buffer.alloc((core ? 1 : 2) + body.length);
    if (core) message.writeUInt8(opcode, 0); else message.writeUInt16LE(opcode, 0);
    body.copy(message, core ? 1 : 2);
    // Proud scalar encoding uses 1 byte for values < 128, not < 256.
    // The reference server therefore uses a 2-byte length for the ~178-byte
    // connection hint frame.
    const width = message.length < 128 ? 1 : message.length < 32768 ? 2 : 4;
    const prefix = Buffer.alloc(3 + width);
    prefix.writeUInt16LE(Codec.MAGIC, 0); prefix.writeUInt8(width, 2);
    if (width === 1) prefix.writeUInt8(message.length, 3);
    else if (width === 2) prefix.writeUInt16LE(message.length, 3);
    else prefix.writeUInt32LE(message.length, 3);
    return Buffer.concat([prefix, message]);
  }
  decode(input) {
    const frames = []; let offset = 0;
    while (input.length - offset >= 3) {
      if (input.readUInt16LE(offset) !== Codec.MAGIC) break;
      const width = input.readUInt8(offset + 2); if (![1, 2, 4].includes(width) || input.length - offset < 3 + width) break;
      const lengthOffset = offset + 3;
      const length = width === 1 ? input.readUInt8(lengthOffset) : width === 2 ? input.readUInt16LE(lengthOffset) : input.readUInt32LE(lengthOffset);
      const header = 3 + width; if (input.length - offset < header + length) break;
      const message = input.subarray(offset + header, offset + header + length);
      if (!message.length) { offset += header + length; continue; }
      const shortOpcode = message.length >= 2 ? message.readUInt16LE(0) : -1;
      const core = message[0] < 64 && !Codec.USER_OPCODES.has(shortOpcode);
      frames.push({ opcode: core ? message[0] : message.readUInt16LE(0), core, payload: message.subarray(core ? 1 : 2), raw: message });
      offset += header + length;
    }
    return { frames, remainder: input.subarray(offset) };
  }
}

export class Connection extends EventEmitter {
  constructor(socket, codec = new Codec()) { super(); this.socket = socket; this.codec = codec; this.crypt = null; this.buffer = Buffer.alloc(0); socket.on('data', data => this.onData(data)); socket.on('close', () => this.emit('close')); socket.on('error', error => this.emit('error', error)); }
  onData(data) { this.buffer = Buffer.concat([this.buffer, data]); const result = this.codec.decode(this.buffer); this.buffer = result.remainder; for (const frame of result.frames) { if(frame.core && frame.opcode===36 && this.crypt){ try { const width=frame.payload[1], start=width===1?3:width===2?4:6; const encrypted=frame.payload.subarray(start,start+(width===1?frame.payload[2]:width===2?frame.payload.readUInt16LE(2):frame.payload.readUInt32LE(2))); const inner=this.crypt.decrypt(encrypted,true); if(inner[0]===1)this.emit('frame',{opcode:1,core:true,payload:inner.subarray(1),raw:inner}); else this.emit('frame',{opcode:inner.readUInt16LE(0),core:false,payload:inner.subarray(2),raw:inner}); } catch(error) { this.emit('error',error); } } else this.emit('frame', frame); } }
  send(opcode, payload = Buffer.alloc(0), core = true) {
    if (core) { this.socket.write(this.codec.encode(opcode, payload, true)); return; }
    // Application messages are RMI core messages.  The stock client ignores
    // an encrypted payload that starts directly with a user opcode.
    const user = Buffer.alloc(2 + payload.length);
    user.writeUInt16LE(opcode);
    Buffer.from(payload).copy(user, 2);
    if (!this.crypt) { this.socket.write(this.codec.encode(1, user, true)); return; }
    const encrypted = this.crypt.encrypt(Buffer.concat([Buffer.from([1]), user]), true);
    const width=encrypted.length<128?1:encrypted.length<32768?2:4;
    const length=Buffer.alloc(1+width);length[0]=width;
    if(width===1)length[1]=encrypted.length;else if(width===2)length.writeUInt16LE(encrypted.length,1);else length.writeUInt32LE(encrypted.length,1);
    this.socket.write(this.codec.encode(36,Buffer.concat([Buffer.from([1]),length,encrypted]),true));
  }
  close() { this.socket.end(); }
}
