import test from 'node:test';
import assert from 'node:assert/strict';
import { proudString } from '../src/protocol/auth.js';
import { readRelayLogin } from '../src/protocol/players.js';

test('relay login reads the complete CRequestLogin payload', () => {
  const account = Buffer.alloc(8); account.writeBigUInt64LE(42n);
  const location = Buffer.alloc(4); location.writeUInt32LE(2017);
  const login = readRelayLogin(Buffer.concat([account, proudString('RelayUser'), location, Buffer.from([1])]));
  assert.equal(login.accountId, 42n);
  assert.equal(login.nickname, 'RelayUser');
  assert.equal(login.roomId, 17);
  assert.equal(login.createdRoom, true);
});
