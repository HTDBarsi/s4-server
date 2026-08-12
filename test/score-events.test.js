import test from 'node:test';
import assert from 'node:assert/strict';
import { GameService } from '../src/services/game.js';

test('kill and suicide events update match player statistics', () => {
  const g = new GameService();
  const m = g.start({ id: 10, mode: 'deathmatch', map: 'station', players: [{ account: 1, team: 0 }, { account: 2, team: 1 }] });
  g.begin(m.id); g.kill(m.id, 1, 2); g.suicide(m.id, 1);
  assert.equal(m.score, 10);
  assert.deepEqual(m.players.map(p => [p.account, p.kills, p.deaths]), [[1, 1, 1], [2, 0, 1]]);
});
