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

test('캐릭터 지정 초는 처음부터 옵션보다 우선하며 일반 곡은 기존 옵션을 따른다', () => {
  assert.equal(startSeconds({ start: 42 }, 'full', 300, 72), 72);
  assert.equal(startSeconds({ start: 42 }, 'highlight', 300, 0), 0);
  assert.equal(startSeconds({ start: 42 }, 'full', 300, null), 0);
});

test('실제 플레이어 경로: 첫 곡 72초, 정지 72초, 다음 곡부터 처음부터 옵션', async (t) => {
  const { createSongPlayer } = await import('../song-player.js');
  const old = Object.getOwnPropertyDescriptor(globalThis, 'document');
  class Element {
    constructor(tag) { this.tagName = tag; this.children = []; this.dataset = {}; this.style = { setProperty() {} }; this.attributes = {}; }
    append(...nodes) { this.children.push(...nodes); }
    replaceChildren(...nodes) { this.children = nodes; }
    setAttribute(k, v) { this.attributes[k] = v; }
    get firstChild() { return this.children[0]; }
    getBoundingClientRect() { return { top: 0, bottom: 100 }; }
  }
  const doc = { createElement: (tag) => new Element(tag), documentElement: { style: { setProperty() {} } } };
  Object.defineProperty(globalThis, 'document', { configurable: true, value: doc });
  t.after(() => { if (old) Object.defineProperty(globalThis, 'document', old); else delete globalThis.document; });
  const calls = [], host = new Element('div'), a = { id: 'a', video: 'a', name: 'a', by: 'a', start: 42 }, b = { id: 'b', video: 'b', name: 'b', by: 'b', start: 32 };
  const api = { PlayerState: { PLAYING: 1, ENDED: 0, BUFFERING: 3 }, Player: class {
    constructor(_spot, options) { calls.push(['initial', options.playerVars.start]); this.events = options.events; queueMicrotask(() => options.events.onReady({ target: this })); }
    playVideo() { this.events.onStateChange({ data: 1, target: this }); }
    pauseVideo() {} destroy() {} unloadModule() {} getCurrentTime() { return 72; } getDuration() { return 300; }
    seekTo(at) { calls.push(['seek', at]); }
    loadVideoById(value) { calls.push(['next', value.startSeconds]); }
  } };
  const player = createSongPlayer({ host, getLibrary: () => [a, b], storage: { getItem: () => 'off', setItem() {} }, loadApi: async () => api });
  try {
    await player.play([a, b], a, { ordered: true, startAt: 72 }); await new Promise(setImmediate);
    const all = (n) => [n, ...n.children.filter((c) => typeof c === 'object').flatMap(all)];
    all(host).find((n) => n.className === 'song-off').onclick(); player.next();
    assert.ok(calls.some(([kind, at]) => kind === 'initial' && at === 72));
    assert.ok(calls.some(([kind, at]) => kind === 'seek' && at === 72));
    assert.ok(calls.some(([kind, at]) => kind === 'next' && at === 0));
    assert.equal(a.start, 42);
  } finally { player.stop(); }
});
