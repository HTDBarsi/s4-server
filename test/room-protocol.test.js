import test from 'node:test';
import assert from 'node:assert/strict';
import { roomDto } from '../src/protocol/rooms.js';
import { roomEnterAck } from '../src/protocol/match.js';

test('room packets contain the reference DTO field sequence', () => {
  const room = { id: 9, name: 'Tutorial', players: [{ accountId: 1 }], state: 'open', timeLimit: 600, scoreLimit: 10 };
  const dto = roomDto(room);
  assert.equal(dto.readUInt32LE(0), 9);
  assert.equal(dto[5], 1);
  assert.equal(dto.readUInt32LE(8), 0);
  const entered = roomEnterAck(room, 28005);
  assert.equal(entered.readUInt32LE(0), 9);
  assert.equal(entered.readUInt32LE(4), 0);
  assert.equal(entered.readUInt32LE(8), 1);
  assert.equal(entered.readUInt32LE(16), 600);
});
