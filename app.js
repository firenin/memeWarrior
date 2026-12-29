import { RANKS, TICKETS, nextCharge, recentCards, tierHistory, versionOf, withObject } from './core.js';
import { GAME } from './game.js';
import { checkNick } from './nickname.js';
import { createSoundPlayer } from './sound.js';

const KEY = 'memewarrior-player'; // 이 브라우저가 누구인지 증명하는 비밀 값
const GIFTED = 'memewarrior-gifted'; // 이미 알린 선물 수
const POLL_MS = 8000;
const OFFLINE = '서버에 연결하지 못했어요. 잠시 뒤 자동으로 다시 시도해요.';
const $ = (id) => document.getElementById(id);
let cards = [], player = null, busy = false, turn = 0, lastFeed = null;
let state = { nick: null, owned: {}, cards: [], players: 0, feed: [], online: [] };
let cancelReveal = null, revealing = false;
const sounds = createSoundPlayer();

function el(tag, className = '', text = '') {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}

// ── 서버: 닉네임, 콜렉션 ──
async function call(options = {}) {
  const response = await fetch('api/game', { ...options, headers: player ? { 'X-Player': player } : {}, signal: AbortSignal.timeout(8000) });
  const body = await response.json();
  if (!response.ok) throw Object.assign(new Error(body.error), { status: response.status });
  return body;
}

function apply(next) {
  if ($('error').textContent === OFFLINE) $('error').textContent = '';
  // 처음 열었을 때 이미 있던 소식은 알리지 않는다
  const news = lastFeed === null ? [] : next.feed.filter((item) => item.n > lastFeed);
  lastFeed = Math.max(lastFeed ?? 0, ...next.feed.map((item) => item.n));
  state = next;
  render();
  notifyGift();
  for (const { nick, card } of news) {
    const name = cards.find((c) => c.id === card)?.name;
    // 내 SSR은 봉투 연출이 끝난 뒤에 알려 결과를 미리 드러내지 않는다
    if (name) setTimeout(notify, nick === next.nick ? 3600 : 0, `${nick} 유저가 ${withObject(name)} 뽑았습니다!`);
  }
}

// 관리자가 보낸 뽑기권을 한 번만 알린다
function notifyGift() {
  if (!state.gifted) return;
  try {
    const more = state.gifted - Number(localStorage.getItem(GIFTED));
    if (more <= 0) return;
    localStorage.setItem(GIFTED, state.gifted);
    notify(`관리자가 뽑기권 ${more}장을 보냈어요!`);
  } catch { /* 저장소가 막혀 있으면 알리지 않는다 */ }
}

// 카드가 추가되거나 등급이 바뀌었으면 새로 불러온다. 카드 창을 보는 중이면 닫은 뒤에 한다.
function refreshCards(version) {
  if (!version || version === versionOf(cards) || $('dialog').open) return false;
  try {
    // 배포가 퍼지는 동안 옛 파일을 또 받을 수 있어 같은 버전으로는 1분에 한 번만 시도한다
    const [last, at] = (sessionStorage.getItem('memewarrior-reload') ?? '').split(' ');
    if (last === version && Date.now() - at < 60000) return false;
    sessionStorage.setItem('memewarrior-reload', `${version} ${Date.now()}`);
  } catch { return false; }
  location.reload();
  return true;
}

async function poll() {
  if (document.hidden || busy) return;
  const started = turn;
  try {
    const next = await call();
    if (started !== turn) return; // 그사이 뽑았다면 옛 상태이므로 버린다
    if (refreshCards(next.version)) return;
    apply(next);
  } catch (error) { console.warn('새 소식을 불러오지 못했어요', error); }
}

// ── SSR 알림: 차례로 하나씩, 카드 창 위에도 보이게 띄운다 ──
const notices = [];
function notify(text) {
  notices.push(text);
  if (notices.length === 1) showNotice();
}
function showNotice() {
  const box = $('notice');
  if (box.matches(':popover-open')) box.hidePopover();
  if (!notices.length) return;
  box.textContent = notices[0];
  box.showPopover();
  setTimeout(() => { notices.shift(); showNotice(); }, 4000);
}

const numberOf = (card) => `No.${String(card.no).padStart(3, '0')}`;
const recordOf = (card) => state.cards.find((c) => c.id === card.id);
const ownersOf = ({ first, owners }) => `최초 보유자 ${first}${owners > 1 ? ` 외 ${(owners - 1).toLocaleString()}명` : ''}`;

function cardNode(card, { tag = '', as = 'div', lazy = false } = {}) {
  const node = el(as, `card ${card.rank}`);
  const pic = el('span', 'pic');
  const photo = el('img'), photos = GAME.photos(card, { small: lazy });
  let tried = 0;
  const loadPhoto = () => {
    const { src, focus, vertical } = photos[tried];
    photo.className = vertical ? 'vertical' : '';
    photo.style.objectPosition = focus;
    photo.src = src;
  };
  photo.alt = GAME.alt(card);
  photo.loading = lazy ? 'lazy' : 'eager';
  photo.decoding = 'async';
  photo.draggable = false;
  const nextPhoto = () => {
    if (++tried < photos.length) loadPhoto();
    else {
      photo.remove();
      pic.prepend(el('span', 'photo-missing', '사진을 불러오지 못했어요'));
    }
  };
  photo.onerror = nextPhoto;
  // 유튜브가 오류 대신 120px짜리 기본 이미지를 돌려주는 경우도 있다.
  photo.onload = () => { if (photo.naturalWidth <= 120) nextPhoto(); };
  loadPhoto();
  pic.append(photo);
  pic.append(el('span', 'rank', card.rank));
  if (tag) pic.append(el('span', 'tag', tag));
  const text = el('span', 'text');
  text.append(el('span', 'no', numberOf(card)), el('b', '', card.name), el('span', 'peak', GAME.line(card)), el('span', 'about', card.about));
  node.append(pic, text);
  return node;
}

function clearReveal() {
  sounds.stop();
  cancelReveal?.();
  cancelReveal = null;
  revealing = false;
  $('dialog').classList.remove('summon', 'ssr-summon', 'ssr-result');
}

function openDialog(nodes, actions) {
  clearReveal();
  $('dialog-body').replaceChildren(...nodes);
  $('dialog-actions').replaceChildren(...actions.map(([label, run]) => {
    const button = el('button', '', label);
    button.onclick = () => run(button);
    return button;
  }));
  if (!$('dialog').open) {
    $('dialog').showModal();
    if ($('notice').matches(':popover-open')) { $('notice').hidePopover(); $('notice').showPopover(); } // 새로 연 창보다 위로
  }
  $('dialog').scrollTop = 0;
  $('dialog-actions').firstChild.focus({ preventScroll: true });
}
const close = ['닫기', () => $('dialog').close()];
const tagOf = ({ isNew, isFirst }) => (isFirst ? '최초 보유' : isNew ? '새 카드' : '중복');

async function share(card, button) {
  const text = `[${card.rank}] ${card.name}\n${card.about}\n${GAME.title}에서 뽑음`;
  const url = location.origin + location.pathname;
  try {
    if (navigator.share) await navigator.share({ text, url });
    else { await navigator.clipboard.writeText(`${text}\n${url}`); button.textContent = '복사했어요'; }
  } catch (error) {
    if (error.name !== 'AbortError') button.textContent = '공유하지 못했어요';
  }
}

// 가장 최근 등급이 오르거나 내렸는지, 그동안 어떤 등급이었는지
function tierNode(card) {
  const list = el('ol', 'tiers');
  list.setAttribute('aria-label', '티어 기록');
  list.append(...tierHistory(card).map(({ rank, when }, i) => {
    const before = card.history[i - 1]?.rank;
    const item = el('li', '', when);
    item.append(el('b', rank, rank));
    if (before) item.append(el('span', '', RANKS.indexOf(rank) > RANKS.indexOf(before) ? '상승' : '하락'));
    return item;
  }));
  const box = el('div', 'tier-box');
  box.append(el('p', '', '티어 기록'), list);
  return box;
}

function showOne(card, { tag = '', caption = '', before = [], reveal = true, ssr = false, cardView = null, sound = false, mine = true } = {}) {
  const box = el('div', reveal ? 'single reveal' : 'single');
  box.append(cardView ?? cardNode(card, { tag }));
  const source = el('p', 'caption', caption);
  for (const { text, url } of GAME.credits(card)) {
    if (!url) { source.append(` ${text}`); continue; }
    const link = el('a', '', text);
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    source.append(' ', link);
  }
  const title = el('p', 'ssr-title', 'SSR 획득!');
  title.setAttribute('role', 'status');
  openDialog([...(ssr ? [title] : []), box, tierNode(card), source], [
    ...before,
    [GAME.link(card)[0], () => window.open(GAME.link(card)[1], '_blank', 'noopener')],
    ...(mine ? [['공유하기', (button) => share(card, button)]] : []),
    close,
  ]);
  if (ssr) $('dialog').classList.add('ssr-result');
  if (sound) void sounds.play(ssr ? 'ssr' : 'reveal');
}

// 뽑는 순간의 연출. 모양은 게임마다 다르고(stage.css), 끝날 때의 빛 색으로 등급을 살짝 알려 준다
function showStage(rank, done) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return done();
  const ssr = rank === 'SSR', stage = el('div', `stage ${rank}`);
  if (ssr) {
    const sparks = el('span', 'ssr-sparks');
    for (let i = 0; i < 24; i++) {
      const spark = el('i');
      spark.style.setProperty('--angle', `${i * 137.5}deg`);
      spark.style.setProperty('--distance', `${110 + i % 5 * 24}px`);
      spark.style.setProperty('--delay', `${1500 + i % 8 * 45}ms`);
      sparks.append(spark);
    }
    stage.append(el('span', 'ssr-rays'), sparks);
  }
  const object = el('div', 'stage-object'), extra = el('div', 'stage-extra');
  if (GAME.stage.object) object.innerHTML = GAME.stage.object;
  else object.append($('envelope').querySelector('svg').cloneNode(true));
  extra.innerHTML = GAME.stage.extra; // game.js에 적힌 고정된 그림
  const message = el('p', 'stage-message', ssr ? GAME.stage.special : GAME.stage.message);
  stage.append(el('span', 'stage-glow'), object, extra, message);
  for (const node of stage.children) if (node !== message) node.setAttribute('aria-hidden', 'true');
  message.setAttribute('role', 'status');

  let active = true;
  const finish = () => { if (active && $('dialog').open) done(); };
  const time = (GAME.stage.time ?? [1400, 2600])[ssr ? 1 : 0];
  stage.style.setProperty('--time', `${time}ms`);
  openDialog([stage], [['바로 확인', finish]]);
  stage.onclick = finish;
  $('dialog').classList.add('summon', ...(ssr ? ['ssr-summon'] : []));
  if (ssr) { void sounds.play('charge'); sounds.preload('ssr'); }
  revealing = true;
  const timer = setTimeout(finish, time);
  cancelReveal = () => { active = false; clearTimeout(timer); };
}

function askAdmin() {
  const input = el('input');
  input.maxLength = 50;
  input.autocomplete = 'off';
  input.placeholder = '하고 싶은 말 (안 써도 돼요)';
  input.setAttribute('aria-label', '하고 싶은 말');
  const error = el('p', 'nick-error');
  error.setAttribute('role', 'alert');
  const form = el('form', 'nick');
  form.append(el('h2', '', '뽑기권 요청하기'), el('p', '', '관리자가 승인하면 뽑기권이 들어와요. 하루 세 번까지 요청할 수 있어요.'), input, error);
  form.onsubmit = async (event) => {
    event?.preventDefault();
    if (busy) return;
    busy = true;
    turn++;
    try {
      apply(await call({ method: 'POST', body: JSON.stringify({ request: input.value }) }));
      $('dialog').close();
    } catch (failure) {
      error.textContent = failure.message === 'too many' ? '오늘은 세 번 모두 요청했어요. 내일 다시 요청해 주세요.' : '요청하지 못했어요. 잠시 뒤 다시 눌러 주세요.';
    } finally { busy = false; }
  };
  openDialog([form], [['요청하기', () => form.onsubmit()], close]);
  input.focus();
}

// 카드를 모두 지우고 새 닉네임으로 다시 시작한다
function askRestart() {
  const input = el('input');
  input.maxLength = 10;
  input.autocomplete = 'off';
  input.placeholder = '새 닉네임 (10자까지)';
  input.setAttribute('aria-label', '새 닉네임');
  const error = el('p', 'nick-error');
  error.setAttribute('role', 'alert');
  const kinds = Object.keys(state.owned).length;
  const form = el('form', 'nick');
  form.append(el('h2', '', '새로 시작하기'), el('p', '', `${state.nick} 닉네임과 모은 카드 ${kinds}종이 모두 지워지고 되돌릴 수 없어요. 남은 뽑기권 ${state.tickets}장은 그대로 이어져요. 이미 남긴 최초 보유 기록과 SSR 알림에는 옛 닉네임이 남아요.`), input, error);
  form.onsubmit = async (event) => {
    event?.preventDefault();
    if (busy) return;
    const { nick, error: wrong } = checkNick(input.value);
    if (wrong) { error.textContent = NICK_ERRORS[wrong]; return input.focus(); }
    busy = true;
    turn++;
    try {
      apply(await call({ method: 'POST', body: JSON.stringify({ restart: nick }) }));
      $('dialog').close();
      notify(`${nick} 닉네임으로 새로 시작했어요!`);
    } catch (failure) {
      error.textContent = NICK_ERRORS[failure.message] ?? '바꾸지 못했어요. 잠시 뒤 다시 눌러 주세요.';
    } finally { busy = false; }
  };
  openDialog([form], [['모두 지우고 새로 시작', () => form.onsubmit()], close]);
  input.focus();
}

const NICK_ERRORS = {
  format: '띄어쓰기와 특수문자 없이 한글, 영문, 숫자로 1~10자를 써 주세요.',
  blocked: '쓸 수 없는 말이 들어 있어요. 다른 닉네임을 골라 주세요.',
  taken: '이미 누가 쓰고 있어요. 다른 닉네임을 골라 주세요.',
};
function askNick(message = '') {
  const input = el('input');
  input.maxLength = 10;
  input.autocomplete = 'off';
  input.setAttribute('aria-label', '닉네임');
  input.placeholder = '닉네임 (10자까지)';
  const error = el('p', 'nick-error', message);
  error.setAttribute('role', 'alert');
  const form = el('form', 'nick');
  form.append(el('h2', '', '닉네임을 정해 주세요'), el('p', '', '가입 없이 이 브라우저에서 계속 쓰는 이름이에요. 다른 사람에게도 보이니 실명은 피해 주세요.'), input, error);
  const submit = async (event) => {
    event?.preventDefault();
    if (busy) return;
    const { nick, error: wrong } = checkNick(input.value);
    if (wrong) { error.textContent = NICK_ERRORS[wrong]; return input.focus(); }
    busy = true;
    turn++;
    player = null;
    try {
      const { id, ...next } = await call({ method: 'POST', body: JSON.stringify({ nick }) });
      player = id;
      try { localStorage.setItem(KEY, id); } catch { $('error').textContent = '이 브라우저에는 저장할 수 없어서 창을 닫으면 닉네임과 카드를 잃어요.'; }
      apply(next);
      $('dialog').close();
    } catch (failure) {
      error.textContent = NICK_ERRORS[failure.message] ?? '등록하지 못했어요. 잠시 뒤 다시 눌러 주세요.';
      input.focus();
    } finally { busy = false; }
  };
  form.onsubmit = submit;
  openDialog([form], [['시작하기', () => submit()]]);
  input.focus();
}

function outOfTickets(left = 0) {
  if ($('dialog').open) $('dialog').close();
  state.tickets = left;
  render();
  $('error').textContent = left ? `10연 뽑기에는 뽑기권 10장이 필요해요. 지금은 ${left}장 있어요.` : `뽑기권을 다 썼어요. ${nextCharge(Date.now() / 1000)}시에 다시 충전돼요.`;
}

// 열 장을 한눈에. 등급이 높은 카드부터 놓는다
function showTen(results, { sound = false } = {}) {
  const found = results.map((r) => ({ ...r, info: cards.find((c) => c.id === r.card) }))
    .sort((a, b) => RANKS.indexOf(b.info.rank) - RANKS.indexOf(a.info.rank));
  const grid = el('div', 'slots ten');
  grid.append(...found.map((r, i) => {
    const node = cardNode(r.info, { as: 'button', tag: tagOf(r), lazy: true });
    node.style.setProperty('--i', i);
    node.onclick = () => showOne(r.info, { reveal: false, before: [['10장 다시 보기', () => showTen(results)]] });
    return node;
  }));
  const fresh = results.filter((r) => r.isNew).length;
  openDialog([grid, el('p', 'caption', `새 카드 ${fresh}장 · 중복 ${10 - fresh}장 · 조각 ${state.shards}/${TICKETS.shards}`)], [
    ...(state.tickets >= 10 ? [[`10연 한 번 더 (${state.tickets}장)`, doTen]] : []),
    close,
  ]);
  if (sound) void sounds.play(found[0].info.rank === 'SSR' ? 'ssr' : 'reveal');
}

const doTen = () => doPull(10);
async function doPull(amount = 1) {
  if (busy || revealing) return;
  if (!player) return askNick();
  if (state.nick && state.tickets < amount) return outOfTickets(state.tickets);
  void sounds.unlock();
  void sounds.play('open');
  busy = true;
  turn++;
  $('error').textContent = '';
  try {
    const { card: id, isNew, isFirst, results, ...next } = await call({ method: 'POST', ...(amount === 10 && { body: '{"count":10}' }) });
    if (results) {
      const infos = results.map((r) => cards.find((c) => c.id === r.card));
      if (infos.includes(undefined)) return location.reload(); // 카드 목록이 새로 바뀌었다
      apply(next);
      showStage(RANKS.findLast((rank) => infos.some((c) => c.rank === rank)), () => showTen(results, { sound: true }));
      return;
    }
    const card = cards.find((c) => c.id === id);
    if (!card) return location.reload(); // 카드 목록이 새로 바뀌었다
    const options = { tag: tagOf({ isNew, isFirst }), caption: isFirst ? '이 카드를 가장 먼저 뽑았어요!' : isNew ? '' : next.shards ? `중복 조각 +1 (${next.shards}/${TICKETS.shards})` : '중복 조각을 다 모아 뽑기권 1장을 받았어요!', before: next.tickets ? [[`한 번 더 뽑기 (${next.tickets}장)`, () => doPull()]] : [], sound: true };
    const cardView = cardNode(card, { tag: options.tag }); // 연출이 도는 동안 사진을 미리 불러온다
    showStage(card.rank, () => showOne(card, { ...options, cardView, ssr: card.rank === 'SSR' }));
    apply(next);
  } catch (error) {
    console.error(error);
    if (error.status === 401) { player = null; return askNick('닉네임 기록을 찾지 못했어요. 다시 정해 주세요.'); }
    if (error.message === 'empty') return amount === 1 ? outOfTickets() : ($('dialog').close(), $('error').textContent = '10연 뽑기에는 뽑기권 10장이 필요해요.');
    $('dialog').close();
    $('error').textContent = '카드를 뽑지 못했어요. 잠시 뒤 다시 눌러 주세요.';
  } finally { busy = false; }
}

// 내 카드는 그대로, 남만 가진 카드는 회색, 아무도 못 뽑은 카드는 ???
function dexNode(card) {
  const record = recordOf(card), count = state.owned[card.id];
  if (!record) {
    const node = el('div', `card locked ${card.rank}`);
    node.append(el('span', 'rank', card.rank), el('b', '', '???'), el('span', 'no', numberOf(card)));
    return node;
  }
  const node = cardNode(card, { as: 'button', tag: count > 1 ? `${count}장` : count ? '' : '미보유', lazy: true });
  node.lastChild.append(el('span', 'first', ownersOf(record)));
  node.onclick = () => showOne(card, { caption: `${count ? '' : '아직 내 카드가 아니에요 · '}${ownersOf(recordOf(card))} ·`, reveal: false, mine: Boolean(count) });
  if (!count) node.classList.add('missing');
  return node;
}

// 콜렉션에서 고른 등급·보유·정렬·검색에 맞는 카드
const dexRank = { value: '' };
function dexCards() {
  const have = $('dex-have').value, sort = $('dex-sort').value;
  const query = $('dex-search').value.normalize('NFC').toLowerCase().replace(/\s/g, '');
  const number = query.replace(/^no\.?/, '');
  return cards.filter((card) => {
    const mine = Boolean(state.owned[card.id]), known = Boolean(recordOf(card));
    if (dexRank.value && card.rank !== dexRank.value) return false;
    if (have && have !== (mine ? 'mine' : known ? 'missing' : 'locked')) return false;
    if (!query) return true;
    if (/^\d+$/.test(number)) return card.no === Number(number) || (known && GAME.searchText(card).includes(query));
    return known && GAME.searchText(card).toLowerCase().replace(/\s/g, '').includes(query); // 아무도 못 뽑은 카드의 이름은 알려 주지 않는다
  }).sort((a, b) => (sort === 'rank' ? RANKS.indexOf(b.rank) - RANKS.indexOf(a.rank) : sort === 'peak' ? GAME.sort(a, b) : 0) || a.no - b.no);
}

function renderRanks() {
  const buttons = ['', ...RANKS.toReversed()].map((rank) => {
    const all = cards.filter((c) => !rank || c.rank === rank);
    const button = el('button', rank, rank || '전체');
    button.append(el('span', '', `${all.filter((c) => state.owned[c.id]).length}/${all.length}`));
    button.setAttribute('aria-pressed', String(dexRank.value === rank));
    button.onclick = () => { dexRank.value = rank; renderDex(); [...$('dex-ranks').children].find((b) => b.getAttribute('aria-pressed') === 'true').focus(); };
    return button;
  });
  $('dex-ranks').replaceChildren(...buttons);
}

// 조건을 바꾸면 목록 처음부터 보여 준다
function renderDex() {
  render();
  const top = $('view-dex').querySelector('.dex-bar').offsetTop;
  if (scrollY > top) scrollTo(0, top);
}

// 옛날 카페의 접속자 상자처럼, 방금 들어온 사람이 맨 위에 온다
const SHOW_ONLINE = false; // 사람이 적을 때는 숨긴다. true로 바꾸면 다시 보인다
let drawnOnline = '';
function renderOnline() {
  const key = JSON.stringify([state.online, state.players, state.nick]);
  if (!SHOW_ONLINE || !state.online || key === drawnOnline) return;
  drawnOnline = key;
  $('online-count').textContent = `(${state.online.length})`;
  $('players').textContent = state.players.toLocaleString();
  $('online-list').replaceChildren(...(state.online.length ? state.online.map((nick) => {
    const item = el('li', nick === state.nick ? 'me' : '', nick);
    if (nick === state.nick) item.append(el('span', '', '(나)'));
    return item;
  }) : [el('li', 'none', '접속 중인 회원이 없어요')]));
  $('online').hidden = false;
}

function renderTickets() {
  const { nick, tickets, shards, pity, request } = state;
  $('tickets').hidden = !nick;
  if (!nick) return;
  $('ticket-count').textContent = `뽑기권 ${tickets}장`;
  $('ticket-next').textContent = tickets >= TICKETS.max ? '· 가득 찼어요' : `· ${nextCharge(Date.now() / 1000)}시에 충전`;
  $('ticket-more').textContent = `중복 조각 ${shards}/${TICKETS.shards} · ${Math.max(1, TICKETS.pity + 1 - pity)}번 안에 SSR 확정`;
  $('ask').hidden = tickets > 0 || request === 'wait';
  $('ask-note').textContent = tickets > 0 ? '' : request === 'wait' ? '요청했어요. 관리자의 승인을 기다리고 있어요.' : request === 'no' ? '지난 요청은 승인되지 않았어요.' : '';
  if (tickets > 0 && $('error').textContent.match(/^(뽑기권을 다|10연)/)) $('error').textContent = '';
}

let drawnDex = '', shownDex = [];
function render() {
  $('progress').textContent = `${cards.filter((c) => state.owned[c.id]).length}/${cards.length}`;
  renderOnline();
  renderTickets();
  $('restart').hidden = !state.nick;
  $('me').textContent = state.nick ? `${state.nick} 님의 콜렉션에 담겨요` : '';
  // 바뀐 것이 있을 때만 다시 그려 읽던 위치와 초점을 지킨다
  const key = JSON.stringify([state.owned, state.cards.map((c) => [c.id, c.first]), dexRank.value, $('dex-have').value, $('dex-sort').value, $('dex-search').value]);
  if (key === drawnDex) {
    shownDex.forEach((card, i) => { const line = $('dex').children[i].querySelector('.first'); if (line) line.textContent = ownersOf(recordOf(card)); });
    return;
  }
  drawnDex = key;
  shownDex = dexCards();
  renderRanks();
  $('dex').replaceChildren(...shownDex.map(dexNode));
  $('dex-empty').textContent = shownDex.length ? '' : '조건에 맞는 카드가 없어요.';
}

function show(view) {
  for (const name of ['gacha', 'dex']) {
    $(`view-${name}`).hidden = name !== view;
    $(`tab-${name}`).toggleAttribute('aria-current', name === view);
    if (name === view) $(`tab-${name}`).setAttribute('aria-current', 'page');
  }
  scrollTo(0, 0);
}

function renderRecent() {
  const items = recentCards(cards).map((card) => {
    const [, month, day] = card.history[0].date.split('-').map(Number);
    const item = el('li'), head = el('div', 'recent-head');
    head.append(el('span', `rank ${card.rank}`, card.rank), el('b', '', card.name));
    item.append(head, el('p', '', card.about), el('span', 'recent-meta', `${numberOf(card)} · ${month}월 ${day}일 ${card.slot ? `${card.slot} ` : ''}추가`));
    return item;
  });
  // 넓은 화면에서는 봉투 왼쪽과 오른쪽에 나뉘어 붙는다
  $('recent-left').replaceChildren(...items.slice(0, 3));
  $('recent-right').replaceChildren(...items.slice(3));
  $('recent').hidden = false;
}

async function start() {
  try {
    const response = await fetch('data/memes.json');
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    cards = data.cards;
    renderRecent();
  } catch (error) {
    console.error(error);
    $('error').textContent = '카드 목록을 불러오지 못했어요. 새로고침해 주세요.';
    return;
  }
  $('envelope').onclick = $('pull').onclick = () => doPull();
  $('pull-ten').onclick = doTen;
  $('ask').onclick = askAdmin;
  $('restart').onclick = askRestart;
  try { player = localStorage.getItem(KEY); } catch { /* 저장소가 막혀 있으면 매번 새로 정한다 */ }
  try { apply(await call()); }
  catch (error) { console.error(error); render(); $('error').textContent = OFFLINE; }
  $('pull').disabled = $('pull-ten').disabled = false;
  if (!player || (lastFeed !== null && !state.nick)) askNick();
  setInterval(poll, POLL_MS);
  document.addEventListener('visibilitychange', poll);
}

$('tab-gacha').onclick = () => show('gacha');
$('tab-dex').onclick = () => show('dex');
$('dex-have').onchange = $('dex-sort').onchange = $('dex-search').oninput = renderDex;
$('dialog').addEventListener('close', clearReveal);
$('dialog').addEventListener('cancel', clearReveal);
function renderSoundSetting() {
  $('sound-toggle').hidden = !sounds.available;
  $('sound-toggle').textContent = sounds.enabled ? '소리 켜짐' : '소리 꺼짐';
  $('sound-toggle').setAttribute('aria-pressed', String(sounds.enabled));
}
$('sound-toggle').onclick = () => { sounds.setEnabled(!sounds.enabled); renderSoundSetting(); };
renderSoundSetting();
start();
