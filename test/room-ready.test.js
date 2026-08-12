import test from 'node:test';
import assert from 'node:assert/strict';
import { RoomService } from '../src/services/rooms.js';

test('room begin requires owner and all players ready', () => {
  const rooms = new RoomService(); const room = rooms.create(1, { maxPlayers: 2 }); rooms.join(room.id, 2);
  assert.equal(rooms.canBegin(room.id, 1), false);
  rooms.ready(room.id, 1); rooms.ready(room.id, 2); assert.equal(rooms.canBegin(room.id, 1), true);
  assert.throws(() => rooms.canBegin(room.id, 2), /owner/);
});
