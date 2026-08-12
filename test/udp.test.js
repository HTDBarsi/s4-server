import test from 'node:test';
import assert from 'node:assert/strict';
import { encodeUdpFrame, decodeUdpFrame } from '../src/protocol/udp.js';

test('Proud UDP frame round trips with scalar payload', () => {
  const content = Buffer.concat([Buffer.from([20]), Buffer.alloc(300, 0x5a)]);
  const frame = encodeUdpFrame({ sessionId: 42, id: 7, fragId: 9, content });
  const decoded = decodeUdpFrame(frame);
  assert.equal(decoded.sessionId, 42);
  assert.equal(decoded.id, 7);
  assert.equal(decoded.fragId, 9);
  assert.deepEqual(decoded.content, content);
});

test('UDP decoder rejects corrupted lengths and magic', () => {
  const frame = encodeUdpFrame({ content: Buffer.from([12, ...Array(16).fill(1)]) });
  const badLength = Buffer.from(frame); badLength.writeUInt32LE(1, 4);
  assert.throws(() => decodeUdpFrame(badLength), /length/);
  const badMagic = Buffer.from(frame); badMagic.writeUInt16LE(0, 16);
  assert.throws(() => decodeUdpFrame(badMagic), /magic/);
});
