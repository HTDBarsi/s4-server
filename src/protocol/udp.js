import { Codec } from './codec.js';
import { readScalar } from './crypt.js';

// ProudNet UdpFrameEncoder/Decoder port used by the reference server.
// Header: flag:u16, session:u16, payloadLength:u32, id:u32, fragId:u32,
// NetMagic:u16, then a scalar-length-prefixed Proud message.
export const UDP_MAGIC = Codec.MAGIC;

export function encodeUdpFrame({ sessionId = 0, id = 0, fragId = 0, flag = 0xabcd, content = Buffer.alloc(0) } = {}) {
  const body = Buffer.isBuffer(content) ? content : Buffer.from(content);
  const width = body.length <= 0xff ? 1 : body.length <= 0xffff ? 2 : 4;
  const scalar = Buffer.alloc(1 + width);
  scalar[0] = width;
  if (width === 1) scalar[1] = body.length;
  else if (width === 2) scalar.writeUInt16LE(body.length, 1);
  else scalar.writeUInt32LE(body.length, 1);
  const tail = Buffer.concat([Buffer.from([UDP_MAGIC & 0xff, UDP_MAGIC >> 8]), scalar, body]);
  const out = Buffer.alloc(16 + tail.length);
  out.writeUInt16LE(flag, 0); out.writeUInt16LE(sessionId, 2);
  out.writeUInt32LE(tail.length, 4); out.writeUInt32LE(id, 8); out.writeUInt32LE(fragId, 12);
  tail.copy(out, 16);
  return out;
}

export function decodeUdpFrame(packet) {
  const data = Buffer.isBuffer(packet) ? packet : Buffer.from(packet);
  if (data.length < 21) throw new Error('udp_frame_too_short');
  const flag = data.readUInt16LE(0), sessionId = data.readUInt16LE(2);
  const length = data.readUInt32LE(4), id = data.readUInt32LE(8), fragId = data.readUInt32LE(12);
  if (length !== data.length - 16) throw new Error('udp_frame_length_mismatch');
  if (data.readUInt16LE(16) !== UDP_MAGIC) throw new Error('udp_magic_mismatch');
  const state = { p: 18 };
  const payloadLength = readScalar(data, state);
  const start = state.p, end = start + payloadLength;
  if (end > data.length) throw new Error('udp_payload_truncated');
  return { flag, sessionId, id, fragId, content: data.subarray(start, end) };
}
