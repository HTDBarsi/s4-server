import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { Codec } from '../src/protocol/codec.js';
import { connectionHint, connectSuccess, decryptSessionKey, parseRequestData, PROUD_NET_VERSION, rsa, SERVER_VERSION, RELAY_VERSION } from '../src/protocol/handshake.js';

test('Proud handshake payloads round trip through the reference field order', () => {
  const hint = connectionHint();
  assert.ok(hint.length > 140);
  assert.equal(hint.readDoubleLE(6), 900);
  assert.equal(hint.readInt32LE(20), 128);
  const version = Buffer.alloc(4); version.writeUInt32LE(PROUD_NET_VERSION);
  const request = Buffer.concat([Buffer.from([1, 0]), SERVER_VERSION, version]);
  assert.equal(parseRequestData(request).netVersion, PROUD_NET_VERSION);
  const success = connectSuccess(1, 28003);
  assert.deepEqual(success.subarray(-6), Buffer.from([127, 0, 0, 1, 0x63, 0x6d]));
  assert.equal(success.readUInt32LE(0), 1);
  assert.deepEqual(success.subarray(4, 20), SERVER_VERSION);
  assert.deepEqual(SERVER_VERSION, Buffer.from('0b3ce79b103b3e40be7d9f222702a38c', 'hex'));
  assert.deepEqual(RELAY_VERSION, Buffer.from('d1973aa4e79c5e49ad5f8fe45fde1151', 'hex'));
});

test('RSA session keys can be decrypted by the server handshake key', () => {
  const key = crypto.randomBytes(16);
  const encrypted = crypto.publicEncrypt({ key: rsa.publicKey, padding: crypto.constants.RSA_PKCS1_OAEP_PADDING, oaepHash: 'sha1' }, key);
  assert.deepEqual(decryptSessionKey(encrypted), key);
});
