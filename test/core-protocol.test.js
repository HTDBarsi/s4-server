import test from 'node:test';
import assert from 'node:assert/strict';
import { Codec, Connection } from '../src/protocol/codec.js';
import { ProudCrypt } from '../src/protocol/crypt.js';
import crypto from 'node:crypto';

test('core RMI payload exposes its nested user opcode', () => {
  const codec = new Codec();
  const payload = Buffer.from([0x8a, 0x13, 1, 1]); // Auth C2S opcode 5002
  const frame = codec.decode(codec.encode(1, payload, true)).frames[0];
  assert.equal(frame.opcode, 1);
  assert.equal(frame.core, true);
  assert.equal(frame.payload.readUInt16LE(0), 5002);
});

test('encrypted application messages retain the RMI wrapper', () => {
  const codec = new Codec();
  const crypt = new ProudCrypt(crypto.randomBytes(16));
  const writes = [];
  const connection = { socket: { write: frame => writes.push(frame) }, codec, crypt };
  Connection.prototype.send.call(connection, 5102, Buffer.from([1, 2]), false);
  const outer = codec.decode(writes[0]).frames[0];
  assert.equal(outer.opcode, 36);
  const encrypted = outer.payload.subarray(3, 3 + outer.payload[2]);
  const inner = crypt.decrypt(encrypted, true);
  assert.equal(inner[0], 1);
  assert.equal(inner.readUInt16LE(1), 5102);
  assert.deepEqual(inner.subarray(3), Buffer.from([1, 2]));
});
