import test from 'node:test';
import assert from 'node:assert/strict';
import { characterSlot } from '../src/protocol/account.js';

test('character slot acknowledgement matches the reference three-byte DTO', () => {
  assert.deepEqual(characterSlot(1, 2, 3), Buffer.from([2, 3, 1]));
  assert.equal(characterSlot().length, 3);
});
