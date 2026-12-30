import test from 'node:test';
import assert from 'node:assert/strict';
import { createQueue, startSeconds } from '../song-player.js';

test('재생 목록은 같은 노래를 중복하지 않고 재생 가능한 곡만 쓴다', () => {
  const a = { id: 'a', video: 'one' }, b = { id: 'b', video: 'two' };
  const queue = createQueue([a, a, b, null, { id: 'x' }], () => 0);
  assert.deepEqual(queue, [a, b]);
});

test('처음부터는 0초, 하이라이트는 지정 위치 또는 길이의 3분의 1이다', () => {
  assert.equal(startSeconds({ start: 42 }, 'full', 300), 0);
  assert.equal(startSeconds({ start: 42 }, 'highlight', 300), 42);
  assert.equal(startSeconds({}, 'highlight', 300), 100);
  assert.equal(startSeconds({ start: -10 }, 'highlight', 300), 0);
  assert.equal(startSeconds({ start: 0 }, 'highlight', 300), 0);
});
