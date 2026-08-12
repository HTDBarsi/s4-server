import test from 'node:test';
import assert from 'node:assert/strict';
import { RoomService } from '../src/services/rooms.js';

test('room settings survive creation and password enforcement', () => {
  const rooms = new RoomService();
  const created = rooms.create(1, { name: 'Story', password: 'secret', matchKey: 7, timeLimit: 600, scoreLimit: 10, maxPlayers: 2 });
  assert.equal(created.matchKey, 7); assert.equal(created.timeLimit, 600); assert.equal(created.scoreLimit, 10);
  assert.throws(() => rooms.join(created.id, 2, 'wrong'), /invalid_room_password/);
  const joined = rooms.join(created.id, 2, 'secret');
  assert.equal(joined.players.length, 2);
});
