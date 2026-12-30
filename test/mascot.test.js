import test from 'node:test';
import assert from 'node:assert/strict';
import { MASCOT } from '../games/song/mascot.js';

test('마스코트의 모든 동작은 빠진 값 없이 그려진다', () => {
  for (const [id, move] of Object.entries(MASCOT.MOVES)) {
    const { step, frames } = MASCOT.play(null, id);
    assert.equal(frames.length, move.beats * (move.per ?? 4), id);
    assert.ok(step >= 60, id);
    for (const frame of frames) assert.doesNotMatch(frame, /undefined|NaN|null|Infinity/, id);
  }
});
