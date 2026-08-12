import test from 'node:test';
import assert from 'node:assert/strict';
import { GameService } from '../src/services/game.js';

test('finished matches produce deterministic rewards', () => {
  const g = new GameService();
  const m = g.start({ id: 3, mode: 'arcade', map: 'tutorial', players: [{ account: 7, team: 0 }] });
  g.begin(m.id); g.score(m.id, 50);
  const result = g.finish(m.id);
  assert.equal(result.state, 'finished');
  assert.equal(result.players[0].reward, 30);
  assert.ok(result.endedAt);
});
