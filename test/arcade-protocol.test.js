import test from 'node:test';
import assert from 'node:assert/strict';
import { arcade, readStageInfo, readStageSelect } from '../src/protocol/arcade.js';

test('Arcade acknowledgements use reference DTO widths', () => {
  assert.deepEqual(readStageInfo(arcade.stageInfo(1, 7)), { unk1: 1, unk2: 7 });
  assert.equal(arcade.beginRound().length, 2);
  assert.equal(arcade.stageReady(42).length, 8);
  assert.equal(arcade.loadingSuccess(42).length, 8);
  assert.deepEqual(readStageSelect(arcade.stageSelect(2, 3)), { unk1: 2, unk2: 3 });
  const scores = arcade.scoreSync([{ accountId: 42, unk1: 1, unk2: 2, unk3: 3, unk4: 4, unk5: 5, unk6: 6 }]);
  assert.equal(scores.readUInt32LE(0), 1);
  assert.equal(scores.length, 4 + 32);
});
