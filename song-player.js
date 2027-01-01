// 유튜브 원본을 하나의 상단 플레이어로 재생한다. 카드 창과 수명이 독립적이다.
let youtube;
const loadYoutube = () => (youtube ??= new Promise((resolve, reject) => {
  if (window.YT?.Player) return resolve(window.YT);
  window.onYouTubeIframeAPIReady = () => resolve(window.YT);
  const script = document.createElement('script');
  script.src = 'https://www.youtube.com/iframe_api';
  script.onerror = () => { youtube = null; script.remove(); reject(new Error('유튜브 연결 실패')); };
  document.head.append(script);
}));

export function createQueue(found, rng = Math.random) {
  return [...new Map(found.filter((c) => c?.video).map((c) => [c.id, c])).values()]
    .map((card) => [rng(), card]).sort((a, b) => a[0] - b[0]).map(([, card]) => card);
}

export function startSeconds(card, mode, duration = 0, forced = null) {
  if (Number.isInteger(forced) && forced >= 0 && forced <= 7200) return forced;
  if (mode === 'full') return 0;
  return Math.max(0, Number.isFinite(card.start) ? card.start : duration / 3);
}

export function createSongPlayer({ host, getLibrary, reactions = () => [], details = () => [], onSong = () => {}, onSound = () => {}, onPick = null, pickNote = '', loadApi = loadYoutube, storage = globalThis.localStorage }) {
  let active = null, mode = 'highlight', auto = true, open = false;
  try { mode = storage.getItem('song-highlight') === 'off' ? 'full' : 'highlight'; auto = storage.getItem('song-continue') !== 'off'; } catch { /* 기기 저장 없이도 사용 */ }
  const save = () => { try { storage.setItem('song-highlight', mode === 'full' ? 'off' : 'on'); storage.setItem('song-continue', auto ? 'on' : 'off'); } catch { /* 선택은 이번 재생에 유지 */ } };
  const node = (tag, text = '', className = '') => { const n = document.createElement(tag); n.textContent = text; n.className = className; return n; };
  function stop() {
    const before = active;
    active = null;
    before?.observer?.disconnect();
    before?.unwatch?.();
    clearInterval(before?.clockTimer);
    try { before?.player?.destroy(); } catch { /* 준비 중에 닫힘 */ }
    host.replaceChildren();
    host.hidden = true;
    document.documentElement.style.setProperty('--song-player-height', '0px');
    if (before) { onSong(); onSound(false); }
  }
  async function play(found, first = null, { ordered = false, startAt = null } = {}) {
    const queue = createQueue(found, ordered ? () => 0 : undefined);
    if (!queue.length) return;
    if (first) { const at = queue.findIndex((c) => c.id === first.id); if (at > 0) queue.unshift(...queue.splice(at, 1)); }
    stop();
    const mine = active = { player: null, queue, at: 0, mode, failed: 0, jumped: false, ready: false };
    const box = node('section', '', 'song-player'), screen = node('div', '', 'song-screen'), side = node('div', '', 'song-side');
    box.setAttribute('aria-label', '음악 플레이어');
    const bar = node('div', '', 'amp-titlebar');
    const shutdown = node('button', '✕', 'song-close');
    shutdown.type = 'button'; shutdown.title = '플레이어 닫기'; shutdown.setAttribute('aria-label', '플레이어 닫기'); shutdown.onclick = stop;
    bar.append(node('b', 'ϟ', 'amp-bolt'), node('span', 'SOLSOL PLAYER'), node('small', 'MUSIC SYSTEM'), shutdown);
    bar.firstChild.setAttribute('aria-hidden', 'true');
    const spectrum = node('div', '', 'amp-spectrum');
    spectrum.setAttribute('aria-hidden', 'true');
    const levels = node('span', '', 'amp-levels');
    for (let i = 0; i < 24; i++) {
      const level = node('i');
      level.style.setProperty('--level', `${24 + (i * 37 % 73)}%`);
      level.style.setProperty('--delay', `${i * -73}ms`);
      levels.append(level);
    }
    spectrum.append(levels, node('span', 'SOL / MUSIC', 'amp-spectrum-label'));
    const title = node('p', '', 'song-title'), status = node('p', '', 'song-status');
    status.setAttribute('role', 'status');
    const transport = node('div', '', 'song-transport'), previous = node('button', '⏮', 'song-previous'), pause = node('button', '▶', 'song-pause');
    previous.title = '이전 곡'; previous.setAttribute('aria-label', '이전 곡');
    pause.title = '재생'; pause.setAttribute('aria-label', '재생');
    const next = node('button', '⏭'), off = node('button', '■'), more = node('button', '', 'song-more');
    next.className = 'song-next'; off.className = 'song-off';
    next.title = '다음 곡'; next.setAttribute('aria-label', '다음 곡');
    off.title = '정지'; off.setAttribute('aria-label', '정지');
    const readout = node('div', '', 'amp-readout'), elapsed = node('span', '00:00', 'amp-time');
    const source = node('span', 'YOUTUBE', 'amp-source');
    readout.append(elapsed, spectrum, source);
    const seek = node('input', '', 'song-seek');
    seek.type = 'range'; seek.min = 0; seek.max = 1000; seek.value = 0; seek.disabled = true;
    seek.setAttribute('aria-label', '재생 위치');
    const timeText = (seconds) => { const n = Math.max(0, Math.floor(seconds || 0)); return `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`; };
    const tick = () => {
      if (active !== mine || !mine.ready) return;
      const at = mine.player.getCurrentTime(), duration = mine.player.getDuration();
      elapsed.textContent = timeText(at);
      seek.disabled = !(duration > 0);
      seek.value = duration > 0 ? Math.round(at / duration * 1000) : 0;
      seek.setAttribute('aria-valuetext', `${timeText(at)} / ${timeText(duration)}`);
    };
    seek.oninput = () => {
      if (!mine.ready) return;
      const duration = mine.player.getDuration(), at = duration * Number(seek.value) / 1000;
      mine.player.seekTo(at, true);
      elapsed.textContent = timeText(at);
      seek.setAttribute('aria-valuetext', `${timeText(at)} / ${timeText(duration)}`);
    };
    pause.onclick = () => { if (mine.ready) { if (box.dataset.state === 'playing') mine.player.pauseVideo(); else mine.player.playVideo(); } };
    const votes = node('div', '', 'song-votes'), info = node('div', '', 'song-info');
    info.id = 'song-player-info';
    more.setAttribute('aria-controls', info.id);
    const unfold = () => {
      info.hidden = !open;
      more.textContent = open ? '▴' : '▾';
      more.title = open ? '노래 정보 접기' : '노래 정보 펼치기';
      more.setAttribute('aria-label', more.title);
      more.setAttribute('aria-expanded', String(open));
    };
    more.onclick = () => { open = !open; unfold(); };
    unfold();
    const switches = node('div', '', 'song-switches');
    const toggle = (text, on, change) => {
      const label = node('label', text, 'song-switch'), input = node('input');
      input.type = 'checkbox'; input.setAttribute('role', 'switch'); input.checked = on;
      input.onchange = () => change(input.checked);
      label.append(input); switches.append(label);
      return input;
    };
    // 켜면 하이라이트 지점, 끄면 처음부터. 듣던 곡은 그대로 두고 다음에 트는 곡부터 따른다
    toggle('하이라이트부터', mode === 'highlight', (on) => { mode = on ? 'highlight' : 'full'; save(); });
    toggle('이어 듣기', auto, (on) => { auto = on; save(); }).title = '노래가 끝나면 다음 곡을 이어서 재생해요';
    // 하이라이트라고 생각할 때 누르고, 1초씩 맞춰 들어 본 뒤 저장한다
    const picker = node('div', '', 'song-pick'), here = node('button', '여기부터 하이라이트'), tune = node('div', '', 'song-tune'), clock = node('b');
    let spotAt = 0;
    const say = (at) => `${Math.floor(at / 60)}:${String(at % 60).padStart(2, '0')}`;
    const move = (at) => { spotAt = Math.max(0, at); clock.textContent = say(spotAt); };
    const shut = () => { tune.hidden = true; here.hidden = false; };
    const button = (text, run) => { const b = node('button', text); b.onclick = run; return b; };
    const listen = () => { mine.player.seekTo(spotAt, true); mine.player.playVideo(); };
    const keep = button('저장', async () => {
      const card = current(), at = spotAt; keep.disabled = true;
      try { const text = await onPick(card, at); if (active === mine) { if (current() === card) shut(); status.textContent = text; } }
      catch (error) { if (active === mine) status.textContent = error.message === 'unknown player' ? '닉네임을 정하면 저장할 수 있어요.' : '저장하지 못했어요. 잠시 뒤 다시 눌러 주세요.'; }
      finally { keep.disabled = false; }
    });
    keep.className = 'song-keep';
    tune.append(button('−1초', () => { move(spotAt - 1); listen(); }), clock, button('+1초', () => { move(spotAt + 1); listen(); }), button('들어 보기', listen), keep, button('취소', shut));
    here.onclick = () => { move(Math.round(mine.player.getCurrentTime()) - 1); status.textContent = ''; tune.hidden = false; here.hidden = true; }; // 듣고 누르는 사이 늦어진 1초를 뺀다
    here.disabled = true; picker.hidden = !onPick; shut(); picker.append(here, tune, ...(pickNote ? [node('p', pickNote, 'song-pick-note')] : []));
    transport.append(previous, pause, off, next, more);
    side.append(title, readout, seek, transport, votes, info, switches, picker, status); box.append(bar, screen, side); host.append(box); host.hidden = false;
    const resize = () => document.documentElement.style.setProperty('--song-player-height', `${Math.max(0, host.getBoundingClientRect().bottom) + 12}px`);
    if (globalThis.ResizeObserver) { mine.observer = new ResizeObserver(resize); mine.observer.observe(host); }
    // 카드 창은 플레이어 바로 아래에 놓인다. 플레이어가 머리글 밑에 있으면 화면 맨 위로 올려 자리를 넓힌다
    globalThis.addEventListener?.('scroll', resize, { passive: true });
    mine.unwatch = () => globalThis.removeEventListener?.('scroll', resize);
    const top = host.getBoundingClientRect().top;
    if (top > 0) globalThis.scrollBy?.(0, top);
    resize();
    let forced = startAt;
    const startOf = (duration = 0) => startSeconds(current(), mine.mode, duration, forced);
    const current = () => mine.queue[mine.at % mine.queue.length];
    // 듣는 동안 티어가 바뀔 수 있어 지금 목록에서 다시 찾는다
    mine.fill = () => {
      const card = getLibrary().find((c) => c.id === current().id) ?? current();
      title.replaceChildren(node('b', card.rank, `song-tier ${card.rank}`), node('span', `${card.name} - ${card.by}`));
      info.replaceChildren(...details(card));
    };
    const show = () => { mine.id = current().id; votes.replaceChildren(...reactions(current())); mine.fill(); onSong(); };
    const load = () => {
      if (active !== mine || !mine.ready) return;
      forced = null; mine.jumped = false; mine.mode = mode; mine.captionsUntil = 0; status.textContent = ''; here.disabled = true; shut(); show();
      mine.player.loadVideoById({ videoId: current().video, startSeconds: startOf() });
    };
    // 자막은 꺼진 채로 시작한다. 곡이 시작된 뒤 잠깐만 끄므로 듣는 사람이 CC로 켠 자막은 그대로 둔다
    const hideCaptions = (target) => {
      if (mine.jumped) mine.captionsUntil ||= Date.now() + 4000;
      if (!mine.captionsUntil || Date.now() < mine.captionsUntil) try { target.unloadModule('captions'); } catch { /* 자막이 없는 영상 */ }
    };
    const advance = () => {
      if (mine.queue.length === 1) {
        const rest = createQueue(getLibrary()).filter((c) => c.id !== current().id);
        if (rest.length) mine.queue.push(...rest);
      }
      if (mine.queue.length < 2) { status.textContent = '다음에 재생할 곡이 없어요.'; return; }
      mine.at = (mine.at + 1) % mine.queue.length; load();
    };
    mine.advance = () => { mine.failed = 0; advance(); };
    previous.onclick = () => { if (!mine.ready) return; mine.failed = 0; mine.at = (mine.at - 1 + mine.queue.length) % mine.queue.length; load(); };
    next.onclick = mine.advance;
    // 정지는 노래만 멈추고 처음 위치로 돌린다. 플레이어가 사라지면 아래 목록이 올라와 다른 곡이 눌린다
    off.onclick = () => { if (!mine.ready) return; mine.player.pauseVideo(); mine.player.seekTo(startOf(mine.player.getDuration()), true); setTimeout(tick, 200); };
    previous.disabled = pause.disabled = off.disabled = next.disabled = true;
    show();
    try {
      const YT = await loadApi();
      if (active !== mine) return;
      const spot = node('div'); screen.append(spot);
      mine.player = new YT.Player(spot, {
        width: '100%', height: '100%', videoId: current().video,
        playerVars: { autoplay: 1, start: startOf(), playsinline: 1, rel: 0 },
        events: {
          onReady: ({ target }) => { if (active !== mine) return; mine.player = target; mine.ready = true; previous.disabled = pause.disabled = off.disabled = next.disabled = false; mine.clockTimer = setInterval(tick, 1000); target.playVideo(); tick(); },
          onStateChange: ({ data, target }) => {
            if (active !== mine) return;
            box.dataset.state = data === YT.PlayerState.PLAYING ? 'playing' : 'idle';
            pause.textContent = data === YT.PlayerState.PLAYING ? 'Ⅱ' : '▶';
            pause.title = data === YT.PlayerState.PLAYING ? '일시정지' : '재생';
            pause.setAttribute('aria-label', pause.title);
            if (data !== YT.PlayerState.BUFFERING) onSound(data === YT.PlayerState.PLAYING);
            if (data === YT.PlayerState.PLAYING) {
              if (!mine.jumped) status.textContent = '';
              here.disabled = false;
              hideCaptions(target);
              if (!mine.jumped && forced === null && mine.mode === 'highlight' && !Number.isFinite(current().start) && target.getDuration() > 0) target.seekTo(startOf(target.getDuration()), true);
              mine.jumped = true;
            } else if (data === YT.PlayerState.ENDED && auto) { mine.failed = 0; advance(); }
          },
          onApiChange: ({ target }) => { if (active === mine) hideCaptions(target); }, // 자막 기능이 뒤늦게 붙는 영상
          onAutoplayBlocked: () => { if (active === mine) status.textContent = '영상의 재생 버튼을 눌러 주세요.'; },
          onError: () => {
            if (active !== mine) return;
            if (++mine.failed < mine.queue.length) advance();
            else { status.textContent = '재생할 수 없는 영상이에요. 다른 곡을 골라 주세요.'; }
          },
        },
      });
    } catch { if (active === mine) status.textContent = '플레이어를 불러오지 못했어요. 다른 곡을 누르면 다시 시도해요.'; }
  }
  return { position: () => active?.player?.getCurrentTime?.() ?? 0, play, stop, next: () => { if (active?.ready) active.advance(); }, refresh: () => active?.fill(), get playing() { return active?.id; } }; // refresh: 보유 비율이 바뀌면 설명만 다시 쓴다
}
