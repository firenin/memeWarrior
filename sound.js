// 실제 효과음 주소는 여기서 관리한다. 비어 있는 항목은 재생하지 않는다.
export const SOUND_SOURCES = {
  open: 'sounds/gacha-open.mp3',
  charge: 'sounds/gacha-charge.mp3',
  reveal: 'sounds/gacha-reveal.mp3',
  ssr: 'sounds/gacha-reveal.mp3',
};

export function createSoundPlayer(sources = SOUND_SOURCES) {
  const KEY = 'memewarrior-sound';
  let enabled = true, context = null, master = null, ready = Promise.resolve(), generation = 0;
  const buffers = new Map(), playing = new Set();
  try { enabled = localStorage.getItem(KEY) !== 'off'; } catch { /* 저장소 없이도 소리는 쓸 수 있다 */ }

  function stop() {
    generation++;
    for (const item of playing) {
      item.gain.gain.setTargetAtTime(0, context.currentTime, .008);
      try { item.source.stop(context.currentTime + .04); } catch { /* 이미 끝난 효과음 */ }
    }
    playing.clear();
  }

  function unlock() {
    if (!enabled) return Promise.resolve();
    try {
      if (!context) {
        const AudioContext = globalThis.AudioContext ?? globalThis.webkitAudioContext;
        if (!AudioContext) return Promise.resolve();
        context = new AudioContext();
        master = context.createGain();
        master.gain.value = .6;
        master.connect(context.destination);
      }
      ready = context.resume().catch(() => {});
      return ready;
    } catch { return Promise.resolve(); }
  }

  function load(src) {
    if (!buffers.has(src)) {
      const loading = fetch(src, { signal: AbortSignal.timeout(10000) }).then(async (response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return context.decodeAudioData(await response.arrayBuffer());
      });
      buffers.set(src, loading);
      loading.catch(() => { if (buffers.get(src) === loading) buffers.delete(src); });
    }
    return buffers.get(src);
  }

  // 연출이 끝나는 순간 바로 나도록 미리 받아 둔다. 실패하면 재생할 때 다시 받는다.
  function preload(name) {
    if (enabled && context && sources[name]) load(sources[name]).catch(() => {});
  }

  async function play(name) {
    const src = sources[name];
    if (!enabled || !context || !src) return;
    const ticket = generation;
    try {
      await ready;
      const buffer = await load(src);
      if (!enabled || ticket !== generation || context.state !== 'running') return;
      const source = context.createBufferSource(), gain = context.createGain();
      source.buffer = buffer;
      source.connect(gain).connect(master);
      const item = { source, gain };
      playing.add(item);
      source.onended = () => playing.delete(item);
      source.start();
    } catch { /* 효과음이 막혀도 카드 뽑기는 계속한다 */ }
  }

  function setEnabled(next) {
    enabled = Boolean(next);
    try { localStorage.setItem(KEY, enabled ? 'on' : 'off'); } catch { /* 현재 창에서는 유지 */ }
    if (enabled) void unlock();
    else stop();
  }

  return { unlock, preload, play, stop, setEnabled, get enabled() { return enabled; }, get available() { return Object.values(sources).some(Boolean); } };
}
