import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { SOUND_SOURCES, createSoundPlayer } from '../sound.js';

function audioEnvironment(t, { decode, initiallyMuted = false } = {}) {
  const values = new Map(initiallyMuted ? [['memewarrior-sound', 'off']] : []);
  const calls = { contexts: 0, fetches: 0, starts: 0, stops: 0 };
  class AudioContext {
    constructor() { calls.contexts++; this.state = 'suspended'; this.currentTime = 0; this.destination = {}; }
    async resume() { this.state = 'running'; }
    createGain() { return { gain: { value: 1, setTargetAtTime() {} }, connect(next) { return next; } }; }
    decodeAudioData(data) { return decode ? decode(data) : Promise.resolve({ duration: 1 }); }
    createBufferSource() {
      return { connect(next) { return next; }, start() { calls.starts++; }, stop() { calls.stops++; } };
    }
  }
  const replacements = {
    AudioContext,
    localStorage: { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) },
    fetch: async () => { calls.fetches++; return { ok: true, arrayBuffer: async () => new ArrayBuffer(8) }; },
  };
  for (const [key, value] of Object.entries(replacements)) {
    const descriptor = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
    t.after(() => {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    });
  }
  return { calls, values };
}

test('소리는 사용자 동작으로 시작하고 같은 파일은 한 번만 불러온다', async (t) => {
  const { calls } = audioEnvironment(t);
  const player = createSoundPlayer({ open: 'open.wav' });
  await player.play('open');
  assert.equal(calls.contexts, 0);
  await player.unlock();
  await player.play('open');
  await player.play('open');
  assert.equal(calls.fetches, 1);
  assert.equal(calls.starts, 2);
  player.stop();
  assert.equal(calls.stops, 2);
});

test('건너뛰거나 닫은 연출의 늦게 로딩된 소리는 재생하지 않는다', async (t) => {
  let finishDecode;
  const { calls } = audioEnvironment(t, { decode: () => new Promise((resolve) => { finishDecode = resolve; }) });
  const player = createSoundPlayer({ charge: 'charge.wav' });
  await player.unlock();
  const pending = player.play('charge');
  await new Promise(setImmediate);
  player.stop();
  finishDecode({ duration: 2 });
  await pending;
  assert.equal(calls.starts, 0);
  await player.play('charge');
  assert.equal(calls.starts, 1);
});

test('음소거 설정을 기억하고 끈 동안 오디오를 시작하지 않는다', async (t) => {
  const { calls, values } = audioEnvironment(t, { initiallyMuted: true });
  const player = createSoundPlayer({ ssr: 'ssr.wav' });
  await player.unlock();
  await player.play('ssr');
  assert.equal(calls.contexts, 0);
  player.setEnabled(true);
  await player.play('ssr');
  assert.equal(calls.starts, 1);
  player.setEnabled(false);
  assert.equal(calls.stops, 1);
  assert.equal(values.get('memewarrior-sound'), 'off');
  assert.equal(createSoundPlayer().enabled, false);
});

test('파일 로딩 실패는 무시하고 다음 재생에서 다시 시도한다', async (t) => {
  const { calls } = audioEnvironment(t);
  const player = createSoundPlayer({ reveal: 'reveal.wav' });
  const workingFetch = globalThis.fetch;
  globalThis.fetch = async () => ({ ok: false, status: 404 });
  await player.unlock();
  await player.play('reveal');
  assert.equal(calls.starts, 0);
  globalThis.fetch = workingFetch;
  await player.play('reveal');
  assert.equal(calls.starts, 1);
});

test('미리 받아 둔 소리는 다시 받지 않고, 등록한 소리 파일은 실제로 있다', async (t) => {
  const { calls } = audioEnvironment(t);
  const player = createSoundPlayer({ ssr: 'ssr.mp3' });
  player.preload('ssr');
  assert.equal(calls.fetches, 0);
  await player.unlock();
  player.preload('ssr');
  await player.play('ssr');
  assert.equal(calls.fetches, 1);
  assert.equal(calls.starts, 1);
  for (const src of Object.values(SOUND_SOURCES)) assert.ok(existsSync(new URL(`../${src}`, import.meta.url)), src);
});
