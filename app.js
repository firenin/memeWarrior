import { RANKS, TICKETS, TOP, VOTE_GAP, WISHES, dayOf, nextCharge, plain, recentCards, recentTierChanges, tierHistory, versionOf, withChanges, withObject, withSubject } from './core.js';
import { GAME } from './game.js';
import { checkNick } from './nickname.js';
import { createSoundPlayer } from './sound.js';
import { createSongPlayer } from './song-player.js';
import { createHome } from './home.js';
import { featuredText } from './home-music.js';
import { mascotView } from './pixel.js';

const KEY = 'memewarrior-player'; // 이 브라우저가 누구인지 증명하는 비밀 값
const GIFTED = 'memewarrior-gifted'; // 이미 알린 선물 수
const VISITED = 'memewarrior-visited'; // 마지막으로 방문자 수에 더한 날
const POLL_MS = GAME.song ? 30000 : 8000;
const OFFLINE = '서버에 연결하지 못했어요. 잠시 뒤 자동으로 다시 시도해요.';
const $ = (id) => document.getElementById(id);
let files = []; // 카드 목록 파일 그대로. cards는 여기에 요청으로 바뀐 등급을 더한 것
let cards = [], player = null, busy = false, turn = 0, lastFeed = null;
let state = { nick: null, owned: {}, cards: [], players: 0, feed: [], online: [] };
let cancelReveal = null, revealing = false;
const sounds = createSoundPlayer();
const musicHost = GAME.song ? el('div', 'music-host') : null;
if (musicHost) { musicHost.hidden = true; document.querySelector('header').after(musicHost); }
const library = () => cards.filter((c) => recordOf(c)); // 누구든 한 번이라도 뽑은 노래
const music = GAME.song ? createSongPlayer({ host: musicHost, getLibrary: library, reactions: (card) => voteNode(card), onSong: () => { markPlaying(); home?.markSong(music?.playing); }, onSound: (on) => home?.dance(on), details: (card) => songDetails(card), onPick: pickHighlight, pickNote: '하이라이트라고 생각할 때 눌러 주세요. 여러 사람이 고른 시간이 모이면, 모두가 듣는 이 노래의 하이라이트가 정해져요.' }) : null;
const home = createHome({ moods: GAME.moods, getPlayer: () => player, getState: () => state, renderShop: renderMoods, onAccount: GAME.accounts ? () => openAccount() : null, onCones: (cones) => { turn++; state.cones = cones; home.update(); render(); }, getSongs: library, getGuestSongs: () => cards, playGuest: (card, at) => music?.play([card], card, { ordered: true, startAt: at }), position: (id) => music?.playing === id ? music.position() : null, onPlay: (song) => playSong([song]), onJoin: () => askNick(), onChange: (at) => { if (at?.musicCounts) { turn++; for (const record of state.cards) record.featured = at.musicCounts[record.id] ?? 0; } drawnDex = ''; if (at && $('view-gacha').hidden) show('gacha'); render(); } });
const albumOwned = () => home?.current && !home.current.mine ? home.current.owned : state.owned;
const shared = () => Boolean(home) && (!home.current || home.current.mine); // 음악앨범은 모두가 함께 채운다. 친구 홈에서만 그 친구가 뽑은 노래를 센다
const inAlbum = (card) => Boolean(shared() ? recordOf(card) : albumOwned()[card.id]);

// 뽑기에 쓰는 것의 이름. 솔솔노래는 그 시절 문자 보내던 '알'이라고 부른다. many(3, '을', '를')은 '알 3개를'처럼 조사를 맞춘다
const [TICKET, TICKET_UNIT] = GAME.ticket ?? ['뽑기권', '장'];
const some = (n, closed = '', open = closed) => `${n}${TICKET_UNIT}${(TICKET_UNIT.charCodeAt(0) - 0xac00) % 28 ? closed : open}`, many = (...args) => `${TICKET} ${some(...args)}`;

function el(tag, className = '', text = '') {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}

if (GAME.song) {
  for (const [id, label] of [['dex-have', '노래 보기'], ['dex-sort', '정렬'], ['dex-search', '노래 찾기']]) {
    const input = $(id), field = el('label', `album-field ${id === 'dex-search' ? 'album-search' : ''}`);
    field.append(el('span', '', label)); input.before(field); field.append(input);
  }
  const resultHead = el('div', 'album-list-head'), resultCount = el('p');
  resultCount.id = 'dex-result-count'; resultCount.setAttribute('role', 'status');
  resultHead.append(el('h3', '', '수록곡'), resultCount); $('dex-empty').before(resultHead);
  const form = $('wish-form'), heading = el('div', 'wish-form-head');
  heading.append(el('span', '', 'TO. 방울이'), el('small', '', `하루 ${WISHES}곡`), el('h3', '', '신청곡 남기기'));
  form.prepend(heading);
  form.elements.title.placeholder = '노래 제목을 적어 주세요';
  form.elements.artist.placeholder = '가수 또는 그룹 이름';
  const memo = el('textarea'); memo.name = 'memo'; memo.maxLength = form.elements.memo.maxLength; memo.rows = 3;
  memo.placeholder = '이 노래가 떠오른 순간은?'; form.elements.memo.replaceWith(memo);
  form.querySelector('label small').textContent = '선택';
  form.querySelector('button.primary').textContent = '신청곡 보내기';
  const count = el('span'); count.id = 'wish-count'; $('wish-title').append(count);
}

// ── 서버: 닉네임, 콜렉션 ──
async function call(options = {}) {
  const response = await fetch('api/game', { ...options, headers: { ...(player && { 'X-Player': player }), ...options.headers }, signal: AbortSignal.timeout(8000) });
  const body = await response.json();
  if (!response.ok) throw Object.assign(new Error(body.error), { status: response.status });
  mergeRanks(body.ranks);
  return body;
}

// ── 하이라이트 위치: 내가 고른 곳, 모두의 값, 카드에 적힌 값 순서로 쓴다 ──
const setStart = (id, at) => { for (const c of [...files, ...cards]) if (c.id === id) c.start = at; };
async function loadHighlights() {
  if (!music) return;
  try {
    const response = await fetch('api/highlight', { headers: { ...(player && { 'X-Player': player }) }, signal: AbortSignal.timeout(8000) });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const { starts, mine } = await response.json();
    for (const [id, at] of Object.entries({ ...starts, ...mine })) setStart(id, at);
  } catch (error) { console.warn('하이라이트 위치를 불러오지 못했어요', error); }
}
async function pickHighlight(card, at) {
  let key = null; // 이 브라우저에서 관리자 페이지에 들어가 있으면 관리자 값으로 저장한다
  try { key = localStorage.getItem('warrior-admin'); } catch { /* 저장소가 막힘 */ }
  const send = async (headers) => { const response = await fetch('api/highlight', { method: 'POST', headers, body: JSON.stringify({ card: card.id, at }), signal: AbortSignal.timeout(8000) }); return [response.ok, await response.json()]; };
  let [ok, got] = await send(key ? { 'X-Admin': key } : { ...(player && { 'X-Player': player }) });
  if (!ok && key && got.error === 'wrong key') [ok, got] = await send({ ...(player && { 'X-Player': player }) });
  if (!ok) throw new Error(got.error);
  setStart(card.id, at); card.start = at;
  if (got.count === undefined) return '모두의 하이라이트로 저장했어요.';
  if (got.admin) return '내 하이라이트로 저장했어요.';
  return got.count >= got.need ? '저장했어요. 모두의 하이라이트가 됐어요!' : `내 하이라이트로 저장했어요. ${got.need - got.count}명이 더 비슷한 곳을 고르면 모두에게 바뀌어요.`;
}

let mergedRanks = '[]';
function mergeRanks(ranks = []) {
  const key = JSON.stringify(ranks);
  if (key === mergedRanks) return;
  mergedRanks = key;
  cards = withChanges(files, ranks);
  renderRecent();
}

function apply(next) {
  if ($('error').textContent === OFFLINE) $('error').textContent = '';
  // 처음 열었을 때 이미 있던 소식은 알리지 않는다
  const news = lastFeed === null ? [] : next.feed.filter((item) => item.n > lastFeed);
  lastFeed = Math.max(lastFeed ?? 0, ...next.feed.map((item) => item.n));
  state = next;
  home?.update();
  render();
  notifyGift();
  for (const { nick, card } of news) {
    const info = cards.find((c) => c.id === card);
    // 내 SSR은 봉투 연출이 끝난 뒤에 알려 결과를 미리 드러내지 않는다
    if (info) setTimeout(notify, nick === next.nick ? 3600 : 0, GAME.song ? `[${nick}]${withSubject(nick).slice(nick.length)} [${info.name} - ${info.by}] 뽑았습니다!` : `${nick} 유저가 ${withObject(info.name)} 뽑았습니다!`);
  }
}

// 관리자가 보낸 뽑기권과 솔방울을 한 번만 알린다
function notifyGift() {
  for (const [key, sum, what] of [[GIFTED, state.gifted, (n) => many(n, '을', '를')], [`${GIFTED}-cones`, state.cone_gifts, (n) => `솔방울 ${n}개를`]]) {
    if (!sum) continue;
    try {
      const more = sum - Number(localStorage.getItem(key));
      if (more <= 0) continue;
      localStorage.setItem(key, sum);
      notify(`관리자가 ${what(more)} 보냈어요!`);
    } catch { /* 저장소가 막혀 있으면 알리지 않는다 */ }
  }
}

// 카드가 추가되거나 등급이 바뀌었으면 새로 불러온다. 카드 창을 보는 중이면 닫은 뒤에 한다.
function refreshCards(version) {
  if (!version || version === versionOf(files) || $('dialog').open) return false;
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
  photo.style.visibility = 'hidden'; // 기본 이미지가 잠깐 비치지 않게 진짜 그림이 온 뒤에 보인다
  photo.onload = () => { if (photo.naturalWidth <= 120) nextPhoto(); else photo.style.visibility = ''; };
  loadPhoto();
  pic.append(photo);
  pic.append(el('span', 'rank', card.rank));
  if (tag) pic.append(el('span', 'tag', tag));
  const text = el('span', 'text');
  text.append(el('span', 'no', numberOf(card)), el('b', '', card.name), el('span', 'peak', GAME.line(card)), el('span', 'about', card.about));
  node.append(pic, text);
  return node;
}

// 지금 나오는 노래의 그림에는 재생 표시 대신 움직이는 막대를 보인다
function markPlaying() {
  for (const pic of document.querySelectorAll('.pic.playable')) pic.classList.toggle('playing', pic.dataset.card === music.playing);
  for (const row of document.querySelectorAll('.amp-track-row')) {
    const current = row.dataset.card === music.playing;
    row.classList.toggle('is-playing', current);
    if (current) row.setAttribute('aria-current', 'true'); else row.removeAttribute('aria-current');
  }
}

function clearReveal() {
  sounds.stop();
  cancelReveal?.();
  cancelReveal = null;
  revealing = false;
  $('dialog').classList.remove('summon', 'ssr-summon', 'ssr-result');
}

function openDialog(nodes, actions, actionHost = null) {
  const actionBar = $('dialog-actions');
  $('dialog').append(actionBar); // 제목 쪽의 버튼도 내용 교체 전에 보존한다.
  clearReveal();
  $('dialog-body').replaceChildren(...nodes);
  actionBar.replaceChildren(...actions.map(([label, run]) => {
    const button = el('button', '', label);
    button.onclick = () => run(button);
    return button;
  }));
  if (actionHost) actionHost.append(actionBar);
  if (!$('dialog').open) {
    const songCard = GAME.song && nodes.some((n) => n.classList?.contains('single') || n.classList?.contains('ten') || n.classList?.contains('stage'));
    $('dialog').classList.toggle('song-card-dialog', Boolean(songCard));
    if (songCard) $('dialog').show(); else $('dialog').showModal();
    if ($('notice').matches(':popover-open')) { $('notice').hidePopover(); $('notice').showPopover(); } // 새로 연 창보다 위로
  }
  $('dialog').scrollTop = 0;
  $('dialog-actions').firstChild.focus({ preventScroll: true });
}
const close = ['닫기', () => $('dialog').close()];
// 전체 회원 가운데 이 카드를 가진 사람의 비율
const shareOf = ({ owners }) => {
  const percent = owners / Math.max(1, state.players) * 100;
  return percent > 0 && percent < 1 ? '1% 미만' : `${Math.min(100, Math.round(percent))}%`;
};
// 콜렉션 카드의 보유자 줄. 앨범 게임은 닉네임을 굵게, 보유 비율을 아랫줄에 쓴다
const featuredNode = (card, count = 0) => { const n = el('small', 'song-featured-count', featuredText(count)); n.dataset.featuredSong = card; return n; };
const ownerLines = (record) => [
  ...(GAME.votes ? ['최초 ', el('strong', '', record.first), el('br'), `${shareOf(record)} 보유 중`] : [ownersOf(record)]),
  ...(GAME.moods?.musicHomes ? [el('br'), featuredNode(record.id, record.featured)] : []),
];
const tagOf = ({ isNew, isFirst }) => (isFirst ? '최초 보유' : isNew ? (GAME.song ? '처음 뽑음' : '새 카드') : '중복');

async function share(card, button) {
  const text = `[${card.rank}] ${card.name}\n${card.about}\n${GAME.title}에서 ${GAME.song ? '찾은 노래' : '뽑음'}`;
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
  list.append(...tierHistory(card).map(({ rank, when, up, down }, i) => {
    const before = card.history[i - 1]?.rank;
    const item = el('li', '', when);
    item.append(el('b', rank, rank));
    if (before) item.append(el('span', '', RANKS.indexOf(rank) > RANKS.indexOf(before) ? '상승' : '하락'));
    if (up !== undefined) item.append(el('small', '', `붐업 ${up} · 붐다운 ${down}`));
    return item;
  }));
  const box = el('div', 'tier-box');
  box.append(el('p', '', '티어 기록'), list);
  return box;
}

// 솔솔플레이어의 펼쳐보기에 넣을 곡 설명
function songDetails(card) {
  const record = recordOf(card), owner = el('p');
  if (record?.first) owner.append('최초 보유자 ', el('strong', '', record.first), ` (${shareOf(record)} 보유 중)`);
  return [...(GAME.moods?.musicHomes ? [featuredNode(card.id, record?.featured)] : []), el('p', 'song-year', `${card.year}년 발매`), el('p', '', card.about), ...(record?.first ? [owner] : [])];
}

const reactionViews = new Set(); // 같은 곡이 카드 창과 플레이어에 함께 보일 수 있어 모두 같이 갱신한다
// 다른 요청이 끝나기를 기다렸다가 보낸다. 누른 것이 말없이 버려지지 않게 한다
const idle = async () => { while (busy) await new Promise((resolve) => setTimeout(resolve, 50)); };
const reactionError = (error) => {
  console.error(error);
  return error.status === 401 ? '닉네임 기록을 찾지 못했어요. 새로고침한 뒤 닉네임을 다시 정해 주세요.' : '반영하지 못했어요. 잠시 뒤 다시 눌러 주세요.';
};
// 등급 올림·내림 요청(붐업·붐다운). 같은 것을 다시 누르면 거둔다
function voteNode(card) {
  if (!GAME.votes || !state.nick) return [];
  const box = el('div', 'vote-box'), row = el('div', 'vote-row'), note = el('p', 'vote-note'), like = el('button', 'like');
  const usual = `매시 정각 집계 · ${VOTE_GAP}표 이상 앞서면 등급이 바뀌어요`;
  const draw = (text = usual) => {
    const { up = 0, down = 0, mine = 0 } = state.votes?.[card.id] ?? {};
    [[up, 1], [down, -1]].forEach(([count, dir], i) => {
      row.children[i].lastChild.textContent = `${count}표`;
      row.children[i].setAttribute('aria-pressed', String(mine === dir));
    });
    const liked = state.likes?.[card.id] ?? { count: 0, mine: false };
    like.textContent = `♥ 좋아요 ${liked.count}`;
    like.setAttribute('aria-pressed', String(liked.mine));
    note.textContent = text;
    note.classList.toggle('usual', text === usual);
  };
  for (const [arrow, label, dir, end] of [['👍', '붐업', 1, TOP], ['👎', '붐다운', -1, RANKS[0]]]) {
    const button = el('button', dir > 0 ? 'up' : 'down'), icon = el('i', '', arrow);
    icon.setAttribute('aria-hidden', 'true');
    button.append(icon, el('span', '', label), el('b'));
    const locked = card.rank === end;
    button.setAttribute('aria-disabled', String(locked));
    button.onclick = async (event) => {
      if (event.detail > 1) return; // 두 번 눌러 바로 취소되는 것을 막는다
      if (locked) return draw(dir > 0 ? `이미 가장 높은 ${end}등급이라 붐업할 수 없어요.` : `이미 가장 낮은 ${end}등급이라 붐다운할 수 없어요.`);
      await idle();
      busy = true;
      turn++;
      const again = state.votes?.[card.id]?.mine === dir;
      try { apply(await call({ method: 'POST', body: JSON.stringify({ vote: card.id, dir: again ? 0 : dir }) })); draw(); }
      catch (error) { draw(reactionError(error)); }
      finally { busy = false; }
    };
    row.append(button);
  }
  note.setAttribute('role', 'status');
  row.setAttribute('role', 'group');
  row.setAttribute('aria-label', '등급 투표');
  like.onclick = async (event) => {
    if (event.detail > 1) return;
    await idle();
    busy = true; turn++;
    const liked = !state.likes?.[card.id]?.mine;
    try { apply(await call({ method: 'POST', body: JSON.stringify({ like: card.id, liked }) })); draw(); }
    catch (error) { draw(reactionError(error)); }
    finally { busy = false; }
  };
  row.append(like);
  reactionViews.add({ box, draw });
  box.append(row, note);
  draw();
  return [box];
}

function showOne(card, { tag = '', caption = '', before = [], reveal = true, ssr = false, cardView = null, sound = false, mine = true, list = null } = {}) {
  const box = el('div', reveal ? 'single reveal' : 'single');
  box.append(cardView ?? cardNode(card, { tag }));
  // 카드 창과 10곡 목록은 그대로 두고 위쪽 플레이어에서 튼다
  const listen = () => void playSong(list ?? cards.filter((c) => recordOf(c)), card);
  if (music) {
    const pic = box.querySelector('.pic');
    pic.classList.add('playable');
    pic.dataset.card = card.id;
    const mark = el('span', 'play-mark');
    mark.setAttribute('aria-hidden', 'true');
    mark.append(el('i'), el('i'), el('i'));
    pic.append(mark);
    pic.tabIndex = 0;
    pic.setAttribute('role', 'button');
    pic.setAttribute('aria-label', `${card.name} 듣기`);
    pic.onclick = listen;
    pic.onkeydown = (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); listen(); } };
  }
  const source = el('p', 'caption', GAME.votes ? '' : caption);
  for (const { text, url } of GAME.credits(card)) {
    if (!url) { source.append(` ${text}`); continue; }
    const link = el('a', '', text);
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    source.append(' ', link);
  }
  const title = el('p', 'ssr-title', `${TOP} 획득!`);
  title.setAttribute('role', 'status');
  let below = [tierNode(card), source];
  const record = recordOf(card);
  if (GAME.votes) { // 앨범 카드는 한 장에 모은다: 그림 → 붐업·붐다운 → 노래 설명 → 티어 기록과 출처
    box.querySelector('.pic').after(...voteNode(card));
    const owner = el('p', 'owner');
    if (record?.first) owner.append('최초 보유자 ', el('b', '', record.first), ` (${shareOf(record)} 보유 중)`);
    box.querySelector('.text').append(...(GAME.moods?.musicHomes ? [featuredNode(card.id, record?.featured)] : []), tierNode(card), ...(record?.first ? [owner] : []), ...(caption ? [el('p', 'caption', caption)] : []), source);
    below = [];
  }
  if (GAME.moods && !box.querySelector('.song-card-info')) {
    const cardBody = box.querySelector('.card'), info = el('div', 'song-card-info');
    info.append(cardBody.querySelector('.text'));
    const votes = cardBody.querySelector(':scope > .vote-box');
    if (votes) info.append(votes);
    cardBody.append(info);
  }
  const chrome = [];
  if (GAME.song) {
    const bar = el('div', 'amp-titlebar');
    bar.append(el('span', '', 'SOLSOL / TRACK INFO'), el('small', '', numberOf(card)));
    chrome.push(bar);
  }
  openDialog([...chrome, ...(ssr ? [title] : []), box, ...below], [
    ...before,
    [GAME.link(card)[0], music ? listen : () => window.open(GAME.link(card)[1], '_blank', 'noopener')],
    ...(mine ? [['공유하기', (button) => share(card, button)]] : []),
    close,
  ]);
  if (music) markPlaying();
  if (ssr) $('dialog').classList.add('ssr-result');
  if (sound) void sounds.play(ssr ? 'ssr' : 'reveal');
}

// 팝업을 닫아도 상단 음악 플레이어는 유지한다.
const stopSong = () => music?.stop();
const playSong = (found, first = null) => music?.play(found, first);

// 뽑는 순간의 연출. 모양은 게임마다 다르고(stage.css), 끝날 때의 빛 색으로 등급을 살짝 알려 준다
function showStage(rank, done, previews = []) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return done();
  const ssr = rank === TOP, stage = el('div', `stage ${rank}`);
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
  if (GAME.song) {
    extra.querySelector('.deck-caption')?.classList.add('amp-titlebar');
    const face = extra.querySelector('.deck-card'), lead = previews.find((card) => card.rank === rank) ?? previews[0];
    if (face && lead) {
      const cover = cardNode(lead).querySelector('.pic');
      face.classList.add('has-cover');
      face.replaceChildren(el('span', '', 'SOLSOL / NEW TRACK'), cover, el('b', '', lead.name), el('small', '', GAME.line(lead)));
    }
    const firstLine = extra.querySelector('.deck-readout > span');
    if (firstLine && previews.length > 1) firstLine.textContent = `${previews.length}곡의 추억을 고르는 중`;
  }
  const message = el('p', 'stage-message', ssr ? GAME.stage.special : GAME.stage.message);
  const buddy = GAME.moods?.mascot ? mascotView(GAME.moods.mascot, 'mascot stage-mascot') : null; // 뽑는 동안 곁에서 기다린다
  buddy?.act('wait');
  stage.append(el('span', 'stage-glow'), object, extra, ...(buddy ? [buddy.canvas] : []), message);
  for (const node of stage.children) if (node !== message) node.setAttribute('aria-hidden', 'true');
  message.setAttribute('role', 'status');

  let active = true;
  const finish = () => { buddy?.stop(); if (active && $('dialog').open) done(); };
  if (ssr) $('dialog').addEventListener('close', () => home?.cheer(), { once: true });
  const time = (GAME.stage.time ?? [1400, 2600])[ssr ? 1 : 0];
  stage.style.setProperty('--time', `${time}ms`);
  openDialog([stage], [['바로 확인', finish]]);
  stage.onclick = finish;
  $('dialog').classList.add('summon', ...(ssr ? ['ssr-summon'] : []));
  void sounds.play('open');
  if (ssr) { void sounds.play('charge'); sounds.preload('ssr'); }
  revealing = true;
  const timer = setTimeout(finish, time);
  if (ssr && buddy) setTimeout(() => { if (active && buddy.canvas.isConnected) buddy.act('cheer'); }, time * 0.65);
  cancelReveal = () => { active = false; clearTimeout(timer); buddy?.stop(); };
}

// ── 노래 추가 요청(그 화면이 있는 게임만) ──
const WISH_STATUS = { wait: '확인 중', ok: '추가됐어요', no: '추가하지 못했어요' };
let drawnWishes = '';
function renderWishes() {
  if (!$('wish-list')) return;
  const wishes = state.wishes ?? [], key = JSON.stringify(wishes);
  if (key === drawnWishes) return;
  drawnWishes = key;
  if ($('wish-count')) $('wish-count').textContent = `${wishes.length}곡`;
  $('wish-list').replaceChildren(...(wishes.length ? wishes.map(({ title, artist, status }) => {
    const item = el('li'), text = el('div');
    text.append(el('b', '', title), el('span', '', artist));
    item.append(text, el('em', status, WISH_STATUS[status]));
    return item;
  }) : [el('li', 'none', '아직 요청한 노래가 없어요.')]));
}

async function sendWish(event) {
  event.preventDefault();
  if (!player || !state.nick) return askNick();
  if (busy) return;
  const form = $('wish-form'), title = form.elements.title.value, artist = form.elements.artist.value;
  const say = (text, good = false) => { $('wish-message').textContent = text; $('wish-message').className = good ? 'good' : ''; };
  const found = cards.find((c) => plain(c.name) === plain(title) && plain(c.by ?? '') === plain(artist));
  if (found) return say(`이미 있는 노래예요. ${numberOf(found)}로 들어 있어요.`);
  busy = true;
  turn++;
  const submit = form.querySelector('button.primary'), submitText = submit.textContent;
  submit.disabled = true; submit.textContent = '보내는 중…'; form.setAttribute('aria-busy', 'true');
  try {
    apply(await call({ method: 'POST', body: JSON.stringify({ title, artist, memo: form.elements.memo.value }) }));
    form.reset();
    say('요청했어요! 확인한 뒤 추가할게요.', true);
  } catch (error) {
    say({ exists: '이미 있는 노래예요.', asked: '이미 요청한 노래예요.', format: '노래 제목과 가수를 모두 써 주세요.', 'too many': `요청은 하루 ${WISHES}곡까지예요. 내일 다시 요청해 주세요.` }[error.message] ?? '요청하지 못했어요. 잠시 뒤 다시 눌러 주세요.');
  } finally { busy = false; submit.disabled = false; submit.textContent = submitText; form.removeAttribute('aria-busy'); }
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
  form.append(el('h2', '', `${TICKET} 요청하기`), el('p', '', `관리자가 승인하면 ${TICKET}이 들어와요. 하루 세 번까지 요청할 수 있어요.`), input, error);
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
  form.append(el('h2', '', '새로 시작하기'), el('p', '', `${state.nick} 닉네임과 모은 카드 ${kinds}종${GAME.moods?.goods ? ', 솔방울과 뽑은 물건' : ''}이 모두 지워지고 되돌릴 수 없어요. ${GAME.freshTickets ? `${TICKET}은 처음처럼 ${some(Math.max(TICKETS.join, state.tickets), '으로', '로')} 시작해요.` : `남은 ${many(state.tickets, '은', '는')} 그대로 이어져요.`} 이미 남긴 최초 보유 기록과 ${TOP} 알림에는 옛 닉네임이 남아요.`), input, error);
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
// ── 메일로 가입하고 이어서 하기 ──
const MAIL_ERRORS = {
  format: '메일 주소를 다시 확인해 주세요.', send: '메일을 보내지 못했어요. 잠시 뒤 다시 눌러 주세요.', 'too many': '오늘은 더 보낼 수 없어요. 내일 다시 해 주세요.',
  code: '번호가 달라요. 메일을 다시 확인해 주세요.', expired: '번호를 쓸 수 있는 시간이 지났거나 여러 번 틀렸어요. 번호를 다시 받아 주세요.',
  'no account': '이 메일로 가입한 기록이 없어요. 닉네임을 정하고 시작해 주세요.', joined: '이미 다른 메일로 가입했어요.',
};
async function account(body) {
  const response = await fetch('api/account', { method: 'POST', headers: { ...(player && { 'X-Player': player }) }, body: JSON.stringify(body), signal: AbortSignal.timeout(15000) }), data = await response.json();
  if (!response.ok) throw Object.assign(new Error(data.error), data);
  return data;
}
const useAccount = (id) => { try { localStorage.setItem(KEY, id); } catch { /* 저장소가 막힘 */ } location.reload(); };
function askMail({ login = false, mail = '', sent = false, note = '' } = {}) {
  const form = el('form', 'nick'), error = el('p', 'nick-error', note), input = el('input'), age = el('input'), code = el('input');
  error.setAttribute('role', 'alert');
  Object.assign(input, { type: 'email', autocomplete: 'email', placeholder: '메일 주소', maxLength: 254, value: mail, readOnly: sent }); input.setAttribute('aria-label', '메일 주소');
  Object.assign(code, { inputMode: 'numeric', autocomplete: 'one-time-code', placeholder: '인증 번호 6자리', maxLength: 6 }); code.setAttribute('aria-label', '인증 번호');
  age.type = 'checkbox'; const agree = el('label', 'nick-agree'); agree.append(age, '만 14세 이상이에요');
  form.noValidate = true;
  form.append(el('h2', '', login ? '이어서 하기' : '내 기록 지키기'), el('p', '', sent ? `${mail}로 인증 번호를 보냈어요. 안 보이면 스팸함도 확인해 주세요.` : login ? '가입한 메일로 인증 번호를 보내 드려요.' : '메일로 가입하면 휴대폰을 바꾸거나 브라우저를 지워도 노래와 미니홈피가 그대로 남아요. 비밀번호는 없어요.'), ...(sent ? [code] : [input, ...(login ? [] : [agree, (() => { const p = el('p', 'nick-small', '메일 주소는 인증 번호를 보내고 내 기록을 찾는 데만 써요. '), a = el('a', '', '개인정보 처리방침'); a.href = '/privacy.html'; a.target = '_blank'; p.append(a); return p; })()])]), error);
  const run = async (work) => {
    if (busy) return; busy = true; error.textContent = '';
    for (const b of $('dialog-actions').children) b.disabled = true;
    let next = null;
    try { next = await work(); } catch (failure) { error.textContent = failure.message === 'wait' ? `${failure.left}초 뒤에 다시 받을 수 있어요.` : MAIL_ERRORS[failure.message] ?? MAIL_ERRORS.send; }
    finally { busy = false; for (const b of $('dialog-actions').children) b.disabled = false; }
    next?.();
  };
  const ask = () => {
    const to = input.value.trim();
    if (!sent && !login && !age.checked) { error.textContent = '만 14세 이상인지 확인해 주세요.'; return age.focus(); }
    return run(async () => { await account({ mail: to }); return () => askMail({ login, mail: to, sent: true }); });
  };
  const confirm = (swap = false, digits = code.value.trim()) => run(async () => {
    const got = await account({ mail, code: digits, ...(swap && { swap }) });
    if (got.other) return () => openDialog([(() => { const box = el('div', 'nick'); box.append(el('h2', '', `${got.other}님, 반가워요`), el('p', '', `이 메일로 가입한 기록을 불러올게요. 이 브라우저의 ${got.nick} 닉네임과 모은 노래로는 다시 돌아올 수 없어요.`)); return box; })()], [[`${got.other} 불러오기`, () => account({ mail, code: digits, swap: true }).then(({ id }) => useAccount(id), () => askMail({ login, mail, note: MAIL_ERRORS.expired }))], ['그대로 두기', () => $('dialog').close()]]);
    if (!got.joined) return () => useAccount(got.id);
    return () => { state.member = 1; render(); home?.update(); $('dialog').close(); notify('가입했어요! 이제 어디서나 이어서 할 수 있어요.'); };
  });
  form.onsubmit = (event) => { event.preventDefault(); void (sent ? confirm() : ask()); };
  openDialog([form], [sent ? ['확인', () => confirm()] : ['인증 번호 받기', ask], ...(sent ? [['번호 다시 받기', ask], ['메일 바꾸기', () => askMail({ login, mail })]] : []), login ? ['돌아가기', () => (state.nick ? $('dialog').close() : askNick())] : ['나중에', () => $('dialog').close()]]);
  (sent ? code : input).focus();
}
// 가입한 사람에게는 로그아웃과 가입 해지를 보여 준다
function openAccount() {
  if (!state.member) return askMail();
  const box = el('div', 'nick'), error = el('p', 'nick-error');
  box.append(el('h2', '', `${state.nick}님의 계정`), el('p', '', '메일로 가입했어요. 다른 기기에서는 첫 화면의 "이미 가입했어요"로 이어서 할 수 있어요.'), error);
  openDialog([box], [
    ['로그아웃', () => { try { localStorage.removeItem(KEY); } catch { /* 저장소가 막힘 */ } location.reload(); }],
    ['가입 해지', async () => { if (!globalThis.confirm('메일 기록을 지울까요? 노래와 미니홈피는 이 브라우저에만 남아요.')) return; try { await account({ leave: true }); state.member = 0; render(); home?.update(); $('dialog').close(); notify('가입을 해지했어요.'); } catch { error.textContent = '해지하지 못했어요. 잠시 뒤 다시 눌러 주세요.'; } }],
    close,
  ]);
}
// 처음 온 사람은 10곡을 뽑고, 그 창을 닫으면 가입을 권한다
let welcome = false;
$('dialog').addEventListener('close', () => setTimeout(() => { if (welcome && !$('dialog').open && !busy && !revealing) { welcome = false; if (!state.member) askMail(); } }, 300));

function askNick(message = '') {
  const input = el('input');
  input.maxLength = 10;
  input.autocomplete = 'off';
  input.setAttribute('aria-label', '닉네임');
  input.placeholder = '닉네임 (10자까지)';
  const error = el('p', 'nick-error', message);
  error.setAttribute('role', 'alert');
  const form = el('form', 'nick');
  form.append(el('h2', '', '닉네임을 정해 주세요'), el('p', '', GAME.accounts ? '다른 사람에게도 보이는 이름이에요. 실명은 피해 주세요.' : '가입 없이 이 브라우저에서 계속 쓰는 이름이에요. 다른 사람에게도 보이니 실명은 피해 주세요.'), ...(GAME.joinNote ? [el('p', 'nick-sound', GAME.joinNote)] : []), input, error);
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
      if (home && !home.shop) await home.load(home.current && !home.current.mine ? { publicId: home.current.public_id } : { own: true });
    } catch (failure) {
      error.textContent = NICK_ERRORS[failure.message] ?? '등록하지 못했어요. 잠시 뒤 다시 눌러 주세요.';
      input.focus();
    } finally { busy = false; }
  };
  form.onsubmit = submit;
  openDialog([form], [['시작하기', () => submit()], ...(GAME.accounts ? [['이미 가입했어요', () => askMail({ login: true })]] : [])]);
  input.focus();
}

function outOfTickets(left = 0) {
  if ($('dialog').open) $('dialog').close();
  state.tickets = left;
  render();
  $('error').textContent = left ? `10연 뽑기에는 ${many(10, '이', '가')} 필요해요. 지금은 ${some(left)} 있어요.` : GAME.song ? '' : `${TICKET}을 다 썼어요. ${nextCharge(Date.now() / 1000)}시에 다시 충전돼요.`; // 앨범 게임은 뽑기권 줄에 이미 보인다
  if (!left && GAME.song && !$('ask').hidden) {
    $('ask').scrollIntoView({ block: 'nearest' });
    $('ask').focus({ preventScroll: true });
  }
}

// 열 장을 한눈에. 등급이 높은 카드부터 놓는다
function showTen(results, { sound = false, gained = 0 } = {}) {
  const found = results.map((r) => ({ ...r, info: cards.find((c) => c.id === r.card) }))
    .sort((a, b) => RANKS.indexOf(b.info.rank) - RANKS.indexOf(a.info.rank));
  const grid = el('div', 'slots ten');
  grid.append(...found.map((r, i) => {
    const node = cardNode(r.info, { as: 'button', tag: tagOf(r), lazy: true });
    node.style.setProperty('--i', i);
    if (GAME.song) {
      node.dataset.card = r.info.id;
      node.classList.add('amp-track-row');
      node.title = `${r.info.name} - ${r.info.by} (${r.info.year})`;
      node.querySelector('.text').prepend(el('span', 'amp-track-number', `${String(i + 1).padStart(2, '0')} / TRACK`));
    }
    node.onclick = () => showOne(r.info, { reveal: false, list: found.map((f) => f.info), before: [['10장 다시 보기', () => showTen(results, { gained })]] });
    return node;
  }));
  const fresh = results.filter((r) => r.isNew).length, firsts = GAME.votes ? results.filter((r) => r.isFirst).length : 0;
  const heading = [];
  let actionHost = null;
  if (GAME.song) {
    const bar = el('div', 'amp-titlebar');
    bar.append(el('b', 'amp-bolt', 'ϟ'), el('span', '', 'SOLSOL PLAYLIST'), el('small', '', '10 TRACKS'));
    bar.firstChild.setAttribute('aria-hidden', 'true');
    const intro = el('div', 'amp-result-head'), copy = el('div'), count = el('div', 'amp-track-count');
    copy.append(el('h2', '', '이번에 뽑은 10곡'), el('p', 'amp-result-hint', firsts ? `새로 찾은 ${firsts}곡이 우리의 음악앨범에 담겼어요.` : '곡을 누르면 정보와 노래 듣기가 열려요.'));
    count.append(el('b', '', '10'), el('span', '', '곡 수집 완료'));
    intro.append(copy, count);
    const center = el('div', 'amp-result-center');
    actionHost = center;
    const tiers = el('div', 'amp-result-tiers');
    tiers.setAttribute('aria-label', '뽑힌 등급별 곡 수');
    for (const rank of [...RANKS].reverse()) {
      const amount = found.filter((r) => r.info.rank === rank).length;
      if (amount) tiers.append(el('span', rank, `${rank} · ${amount}곡`));
    }
    const toolbar = el('div', 'amp-result-toolbar');
    if (gained) tiers.append(el('span', 'amp-cones', `솔방울 +${gained}`));
    toolbar.append(intro, center, tiers);
    heading.push(bar, toolbar);
  }
  openDialog([...heading, grid, ...(GAME.song ? [] : [el('p', 'caption', `${firsts ? `숨겨진 노래 ${firsts}곡 발견! · ` : ''}새 카드 ${fresh}장 · 중복 ${10 - fresh}장 · 조각 ${state.shards}/${TICKETS.shards}${gained && GAME.moods?.spins ? ` · 솔방울 +${gained}` : ''}`)])], [
    ...(GAME.song || state.tickets >= 10 ? [[`${GAME.song ? '한 번 더' : '10연 한 번 더'} (${some(state.tickets)})`, doTen]] : []),
    close,
  ], actionHost);
  if (GAME.song) {
    const retry = $('dialog-actions').firstChild;
    retry.disabled = !(state.tickets >= 10);
    retry.title = retry.disabled ? `다시 뽑으려면 ${many(10, '이', '가')} 필요해요.` : '10곡을 다시 뽑아요.';
    if (retry.disabled) retry.nextElementSibling?.focus({ preventScroll: true });
    markPlaying();
  }
  if (sound) {
    welcome = GAME.accounts && !state.member && Object.keys(state.owned).length <= 10; // 처음 뽑은 10곡을 닫으면 가입을 권한다
    void sounds.play(found[0].info.rank === TOP ? 'ssr' : 'reveal');
    if (GAME.song) void playSong(found.map((r) => r.info));
  }
}

// 뽑기는 새 창으로 뜨는 관리자 홈에서 한다. 이미 열려 있으면 듣던 노래가 끊기지 않게 그 창을 앞으로 꺼낸다
const PULLED = 'solsol-pulled'; // 바뀌면 열려 있는 다른 창도 바로 새로 읽는다
let shopWindow = null;
function openShop() {
  if (shopWindow && !shopWindow.closed) { shopWindow.focus(); return true; }
  const width = Math.min(1240, screen.availWidth), height = Math.min(920, screen.availHeight);
  shopWindow = window.open('/?shop', 'solsol-shop', `popup,width=${width},height=${height},left=${Math.max(0, (screen.availWidth - width) / 2)},top=${Math.max(0, (screen.availHeight - height) / 2)}`);
  if (!shopWindow) return false;
  stopSong();
  shopWindow.focus();
  return true;
}
function goShop() {
  if (!player) return askNick();
  if (openShop()) return;
  home.enterShop(); // 새 창이 막힌 브라우저에서는 이 창에서 옮겨 간다
  scrollTo(0, 0);
  void countVisit();
}
const doTen = () => doPull(10);
async function doPull(amount = 1) {
  if (busy || revealing) return;
  if (!player) return askNick();
  if (state.nick && state.tickets < amount) return outOfTickets(state.tickets);
  if (home && !home.shop) return goShop();
  if (home) await countVisit();
  if (busy) return; // 방문을 세는 동안 시작된 중복 뽑기를 막는다
  stopSong();
  void sounds.unlock();
  for (const name of ['open', 'charge', 'reveal', 'ssr']) sounds.preload(name);
  busy = true;
  turn++;
  $('error').textContent = '';
  try {
    const { card: id, isNew, isFirst, results, gained = 0, ...next } = await call({ method: 'POST', ...(amount === 10 && { body: '{"count":10}' }) });
    if (home) try { localStorage.setItem(PULLED, Date.now()); } catch { /* 다른 창은 다음 확인 때 바뀐다 */ }
    if (results) {
      const infos = results.map((r) => cards.find((c) => c.id === r.card));
      if (infos.includes(undefined)) return location.reload(); // 카드 목록이 새로 바뀌었다
      apply(next);
      showStage(RANKS.findLast((rank) => infos.some((c) => c.rank === rank)), () => showTen(results, { sound: true, gained }), infos);
      return;
    }
    const card = cards.find((c) => c.id === id);
    if (!card) return location.reload(); // 카드 목록이 새로 바뀌었다
    const options = { tag: tagOf({ isNew, isFirst }), caption: isFirst ? (GAME.votes ? '' : '이 카드를 가장 먼저 뽑았어요!') : isNew ? '' : next.shards ? `중복 조각 +1 (${next.shards}/${TICKETS.shards})` : `중복 조각을 다 모아 ${many(1, '을', '를')} 받았어요!`, before: next.tickets ? [[`한 번 더 뽑기 (${some(next.tickets)})`, () => doPull()]] : [], sound: true };
    if (gained && GAME.moods) options.caption = [options.caption, `솔방울 +${gained}`].filter(Boolean).join(' · ');
    const cardView = cardNode(card, { tag: options.tag }); // 연출이 도는 동안 사진을 미리 불러온다
    showStage(card.rank, () => showOne(card, { ...options, cardView, ssr: card.rank === TOP }), [card]);
    apply(next);
  } catch (error) {
    console.error(error);
    if (error.status === 401) { player = null; return askNick('닉네임 기록을 찾지 못했어요. 다시 정해 주세요.'); }
    if (error.message === 'empty') return amount === 1 ? outOfTickets() : ($('dialog').close(), $('error').textContent = `10연 뽑기에는 ${many(10, '이', '가')} 필요해요.`);
    $('dialog').close();
    $('error').textContent = '카드를 뽑지 못했어요. 잠시 뒤 다시 눌러 주세요.';
  } finally { busy = false; }
}

// 내 카드는 그대로, 남만 가진 카드는 회색, 아무도 못 뽑은 카드는 ???. 함께 채우는 앨범에서는 누가 뽑았든 같은 모습이다
function dexNode(card) {
  const record = recordOf(card), count = albumOwned()[card.id];
  if (!record) {
    const node = el('div', `card locked ${card.rank}`);
    node.append(el('span', 'rank', card.rank), el('b', '', '???'), el('span', 'no', numberOf(card)));
    return node;
  }
  const ours = shared();
  const node = cardNode(card, { as: 'button', tag: ours ? (count ? '내가 뽑음' : '') : count > 1 ? `${count}장` : count ? '' : '미보유', lazy: true });
  const first = el('span', 'first');
  first.append(...ownerLines(record));
  node.lastChild.append(first);
  if (GAME.votes) node.lastChild.append(el('span', 'like-count', `♥ ${state.likes?.[card.id]?.count ?? 0}`));
  node.onclick = () => showOne(card, { caption: GAME.votes ? '' : `${count ? '' : '아직 내 카드가 아니에요 · '}${ownersOf(recordOf(card))} ·`, reveal: false, mine: ours || Boolean(count) });
  if (!count && !ours) node.classList.add('missing');
  return node;
}

// 콜렉션에서 고른 등급·보유·정렬·검색에 맞는 카드
const dexRank = { value: '' };
function dexCards() {
  const have = $('dex-have').value, sort = $('dex-sort').value;
  const query = $('dex-search').value.normalize('NFC').toLowerCase().replace(/\s/g, '');
  const number = query.replace(/^no\.?/, '');
  return cards.filter((card) => {
    const mine = Boolean(albumOwned()[card.id]), known = Boolean(recordOf(card));
    if (dexRank.value && card.rank !== dexRank.value) return false;
    if (have === 'known' ? !known : have && have !== (mine ? 'mine' : known ? 'missing' : 'locked')) return false;
    if (!query) return true;
    if (/^\d+$/.test(number)) return card.no === Number(number) || (known && GAME.searchText(card).includes(query));
    return known && GAME.searchText(card).toLowerCase().replace(/\s/g, '').includes(query); // 아무도 못 뽑은 카드의 이름은 알려 주지 않는다
  }).sort((a, b) => (sort === 'rank' ? RANKS.indexOf(b.rank) - RANKS.indexOf(a.rank) : sort === 'peak' ? GAME.sort(a, b) : sort === 'likes' ? (state.likes?.[b.id]?.count ?? 0) - (state.likes?.[a.id]?.count ?? 0) : 0) || a.no - b.no);
}

function renderRanks() {
  const buttons = ['', ...RANKS.toReversed()].map((rank) => {
    const all = cards.filter((c) => !rank || c.rank === rank);
    const button = el('button', rank, rank || '전체');
    button.append(el('span', '', `${all.filter(inAlbum).length}/${all.length}`));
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
  $('ticket-count').textContent = many(tickets);
  $('ticket-next').textContent = (GAME.song ? '' : '· ') + (tickets >= TICKETS.max ? '가득 찼어요' : `${nextCharge(Date.now() / 1000)}시에 충전`);
  $('ticket-more').hidden = Boolean(GAME.song); // 앨범 게임은 조각과 확정 횟수를 적지 않는다
  $('ticket-more').replaceChildren(
    el('span', 'ticket-shards', `중복 조각 ${shards}/${TICKETS.shards}`),
    el('span', 'ticket-divider', ' · '),
    el('span', 'ticket-pity', `${Math.max(1, TICKETS.pity + 1 - pity)}번 안에 ${TOP} 확정`),
  );
  $('ask').hidden = tickets > 0 || request === 'wait';
  $('ask-note').textContent = tickets > 0 ? '' : request === 'wait' ? '요청했어요. 관리자의 승인을 기다리고 있어요.' : request === 'no' ? '지난 요청은 승인되지 않았어요.' : '';
  if (tickets > 0 && [`${TICKET}을 다`, '10연'].some((start) => $('error').textContent.startsWith(start))) $('error').textContent = '';
}

let drawnDex = '', shownDex = [];
function render() {
  if (GAME.moods?.musicHomes) {
    const counts = new Map(state.cards.map((record) => [record.id, record.featured ?? 0]));
    for (const label of document.querySelectorAll('[data-featured-song]')) label.textContent = featuredText(counts.get(label.dataset.featuredSong) ?? 0);
  }
  for (const view of reactionViews) { if (view.box.isConnected) view.draw(); else reactionViews.delete(view); }
  music?.refresh();
  if ($('random-play')) $('random-play').disabled = !library().some((c) => c.video);
  if (home) $('view-dex').querySelector('h2').textContent = home.current && !home.current.mine ? `${home.current.nick}님이 뽑은 노래` : '우리의 음악앨범';
  const inside = cards.filter(inAlbum).length, total = GAME.song ? cards.length.toLocaleString() : cards.length;
  $('progress').textContent = `${inside.toLocaleString()}/${total}`;
  if ($('dex-bar')) { $('dex-bar').value = inside / Math.max(1, cards.length); $('dex-count').textContent = `${inside.toLocaleString()} / ${total}곡`; }
  if ($('quest-hidden') && cards.length) { // 모두가 함께 찾은 노래
    const found = cards.filter((c) => recordOf(c)).length;
    $('quest-hidden').textContent = `${(cards.length - found).toLocaleString()}곡`;
    $('quest-found').textContent = `${found.toLocaleString()} / ${cards.length.toLocaleString()}곡`;
    $('quest-bar').value = found / cards.length;
  }
  renderOnline();
  renderTickets();
  renderWishes();
  if ((!home || home.shop) && $('visit-today') && state.visits) for (const name of ['today', 'total']) $(`visit-${name}`).textContent = state.visits[name].toLocaleString();
  $('restart').hidden = !state.nick;
  $('me').replaceChildren(...(state.nick ? [
    el('span', 'profile-owner', `${state.nick} 님의 `),
    el('span', 'profile-destination', '콜렉션에 담겨요'),
    ...(GAME.accounts && !state.member ? [(() => { const b = el('button', 'join-mail', '가입하고 기록 지키기'); b.type = 'button'; b.onclick = () => askMail(); return b; })()] : []),
  ] : []));
  // 바뀐 것이 있을 때만 다시 그려 읽던 위치와 초점을 지킨다
  const key = JSON.stringify([mergedRanks, albumOwned(), state.likes, state.cards.map((c) => [c.id, c.first]), dexRank.value, $('dex-have').value, $('dex-sort').value, $('dex-search').value]);
  if (key === drawnDex) {
    shownDex.forEach((card, i) => { const line = $('dex').children[i].querySelector('.first'); if (line) line.replaceChildren(...ownerLines(recordOf(card))); });
    return;
  }
  drawnDex = key;
  shownDex = dexCards();
  if ($('dex-result-count')) $('dex-result-count').textContent = `${shownDex.length.toLocaleString()}곡`;
  renderRanks();
  $('dex').replaceChildren(...shownDex.map(dexNode));
  $('dex-empty').textContent = shownDex.length ? '' : GAME.song ? '조건에 맞는 노래가 없어요.' : '조건에 맞는 카드가 없어요.';
}

function show(view) {
  for (const name of ['gacha', 'dex', 'wish'].filter((v) => $(`view-${v}`))) {
    $(`view-${name}`).hidden = name !== view;
    $(`tab-${name}`).toggleAttribute('aria-current', name === view);
    if (name === view) $(`tab-${name}`).setAttribute('aria-current', 'page');
  }
  scrollTo(0, 0);
}

// Update news의 두 소식은 높이를 유지하고 각각 따로 스크롤한다.
function renderSongNews() {
  const recent = $('recent'), title = recent.querySelector('.recent-title');
  if (!recent.classList.contains('music-news')) {
    recent.classList.add('music-news');
    const heading = el('h2', '', 'Update news');
    heading.append(el('small', '', 'TODAY STORY'));
    heading.id = 'recent-title'; title.replaceChildren(heading);
    recent.querySelector('.recent-lists').remove();
    $('view-gacha').classList.remove('recent-open');
    const summary = el('div', 'music-news-summary');
    for (const [kind, label] of [['new', '새 노래'], ['tier', '티어 변경']]) {
      const column = el('section', `news-column ${kind}`), heading = el('h3'), count = el('span', 'news-count'), feed = el('ul', 'news-feed');
      heading.id = `news-${kind}-title`; heading.append(el('span', '', label), count);
      column.dataset.kind = kind; column.setAttribute('aria-labelledby', heading.id);
      feed.id = `music-news-${kind}`; feed.tabIndex = 0; feed.setAttribute('aria-labelledby', heading.id);
      column.append(heading, feed); summary.append(column);
    }
    title.after(summary);
  }
  const added = recentCards(cards), changed = recentTierChanges(cards);
  const when = ({ date, time }) => {
    const [, month, day] = date.split('-').map(Number);
    return `${month}월 ${day}일${time ? ` ${time}` : ''}`;
  };
  for (const [kind, headlines, empty] of [
    ['new', added.map((card) => `${card.name} · ${card.by}`), '아직 새로 들어온 노래가 없어요.'],
    ['tier', changed.map((change) => `${change.card.name} · ${change.from} → ${change.rank} (${when(change)})`), '아직 티어가 변경된 노래가 없어요.'],
  ]) {
    const column = recent.querySelector(`[data-kind="${kind}"]`), feed = column.querySelector('.news-feed'), scroll = feed.scrollTop;
    column.querySelector('.news-count').textContent = `${headlines.length}곡`;
    feed.replaceChildren(...(headlines.length ? headlines : [empty]).map((text) => {
      const item = el('li', `news-headline ${kind}${headlines.length ? '' : ' news-empty'}`);
      item.append(el('span', 'news-headline-text', text)); return item;
    }));
    feed.scrollTop = scroll;
  }
  recent.hidden = false;
}

function renderRecent() {
  if (GAME.song && GAME.moods) { renderSongNews(); return; }
  const items = recentCards(cards).map((card) => {
    const [, month, day] = card.history[0].date.split('-').map(Number);
    const item = el('li'), head = el(GAME.expandRecent ? 'span' : 'div', 'recent-head');
    head.append(el('span', `rank ${card.rank}`, card.rank), el('b', '', card.name));
    if (GAME.expandRecent) {
      const details = el('details', 'recent-entry'), summary = el('summary');
      summary.append(head, el('span', 'recent-about', card.about));
      details.append(summary);
      item.append(details);
    } else item.append(head, el('p', '', card.about));
    item.append(el('span', 'recent-meta', `${numberOf(card)} · ${month}월 ${day}일 ${card.slot ? `${card.slot} ` : ''}추가`));
    return item;
  });
  // 넓은 화면에서는 봉투 왼쪽과 오른쪽에 나뉘어 붙는다
  $('recent-left').replaceChildren(...items.slice(0, 3));
  $('recent-right').replaceChildren(...items.slice(3));
  $('recent').hidden = false;
  const title = document.querySelector('.recent-title');
  if (!GAME.expandRecent || title.querySelector('button')) return;
  // 솔솔노래의 새 노래 목록은 화면 크기에 관계없이 접힌 상태로 시작한다.
  const fold = el('button', 'recent-fold', GAME.moods ? '새로 들어온 노래' : 'NEW PLAYLIST');
  const set = (open) => { fold.setAttribute('aria-expanded', String(open)); $('view-gacha').classList.toggle('recent-open', open); };
  const wide = matchMedia('(min-width: 1280px)');
  let chosen = false;
  fold.onclick = () => { chosen = true; set(fold.getAttribute('aria-expanded') !== 'true'); };
  if (GAME.moods && !GAME.song) wide.addEventListener('change', () => { if (!chosen) set(wide.matches); });
  title.append(fold);
  set(Boolean(!GAME.song && GAME.moods && wide.matches));
}

function visited() { try { return localStorage.getItem(VISITED); } catch { return null; } }

// 미니홈피 문구(있는 게임만). 새로고침할 때마다 바꾸고, 바로 앞에 나온 것은 피한다
function renderMoods() {
  if (!GAME.moods) return;
  const { titles, covers, flow, diary, sign, shopTops, shopLeads } = GAME.moods, KEPT = 'memewarrior-moods';
  let last = [];
  try { last = JSON.parse(localStorage.getItem(KEPT)) ?? []; } catch { /* 못 읽으면 아무거나 고른다 */ }
  const pick = (count, before) => { const at = Math.floor(Math.random() * count); return at === before ? (at + 1) % count : at; };
  const next = [pick(diary.length, last[0]), pick(sign.length, last[1]), pick(covers.length, last[2]), pick(titles.length, last[3]), pick(shopTops.length, last[4]), pick(shopLeads.length, last[5])];
  // 관리자 상단멘트. 메인멘트는 아래에서 두 줄로 넣는다
  if (document.body.dataset.home === 'shop') document.querySelector('.home-description').textContent = shopTops[next[4]];
  const heading = document.querySelector('.intro h1, .intro h2');
  if (heading) heading.textContent = titles[next[3]];
  try { localStorage.setItem(KEPT, JSON.stringify(next)); } catch { /* 저장소가 막혀 있어도 고른 문구는 보인다 */ }
  const cover = covers[next[2]], frame = document.querySelector('.profile-art');
  if (frame) {
    frame.setAttribute('aria-label', `${cover.alt} 그림`);
    frame.style.color = cover.ink;
    frame.querySelector('.cover-art').innerHTML = `<svg viewBox="0 0 200 224" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${cover.art}</svg>`;
    document.querySelector('.profile-mood b').textContent = cover.mood;
  }
  for (const [name, lines] of [['cover-note', cover.note], ['cover-sticker', cover.sticker], ['profile-diary', diary[next[0]]], ['profile-sign', sign[next[1]]], ['quest-lead', shopLeads[next[5]]]]) {
    document.querySelector(`.${name}`)?.replaceChildren(...lines.flatMap((line, i) => (i ? [el('br'), line] : [line])));
  }
  const text = flow.map((line) => [Math.random(), line]).sort((a, b) => a[0] - b[0]).slice(0, 6).map(([, line]) => line).join('   ·   ');
  const spans = document.querySelectorAll('.flow span');
  for (const span of spans) span.textContent = text;
  // 문구 길이가 달라도 같은 빠르기로 흐른다(1초에 36px)
  for (const span of spans) span.style.animationDuration = `${Math.round(spans[0].offsetWidth / 36)}s`;
}

// 관리자 홈의 Today·Total. 브라우저마다 하루 한 번만 더한다
async function countVisit() {
  const today = String(dayOf(Date.now() / 1000));
  if (visited() === today) return;
  try { localStorage.setItem(VISITED, today); } catch { /* 저장소가 막혀 있으면 올 때마다 센다 */ }
  try { apply(await call({ headers: { 'X-Visit': '1' } })); } catch (error) { console.warn('방문을 세지 못했어요', error); }
}

async function start() {
  // HTML의 임시 문구와 빈 수치를 먼저 보여 주지 않고, 최초 홈 전환·방문 집계까지 마친 뒤 공개한다.
  try { await initialize(); }
  finally {
    document.documentElement.removeAttribute('data-home-loading');
    document.body.removeAttribute('aria-busy');
    $('home-loading')?.remove();
  }
}

async function initialize() {
  try {
    const response = await fetch('data/memes.json');
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    cards = files = data.cards;
    renderRecent();
  } catch (error) {
    console.error(error);
    $('error').textContent = '카드 목록을 불러오지 못했어요. 새로고침해 주세요.';
    return;
  }
  try { player = localStorage.getItem(KEY); } catch { /* 저장소가 막혀 있으면 매번 새로 정한다 */ }
  void loadHighlights();
  $('pull').onclick = () => doPull();
  if (!GAME.song) $('envelope').onclick = $('pull').onclick; // 앨범 게임의 미니룸은 보기만 한다
  $('pull-ten').onclick = doTen;
  if ($('random-play')) $('random-play').onclick = () => playSong(library());
  $('ask').onclick = askAdmin;
  $('restart').onclick = askRestart;
  try {
    const today = String(dayOf(Date.now() / 1000)), first = !home && $('visit-today') && visited() !== today;
    apply(await call(first ? { headers: { 'X-Visit': '1' } } : {}));
    if (first) try { localStorage.setItem(VISITED, today); } catch { /* 저장소가 막혀 있으면 열 때마다 센다 */ }
  }
  catch (error) { console.error(error); render(); $('error').textContent = OFFLINE; }
  $('pull').disabled = $('pull-ten').disabled = false;
  if (home && new URL(location.href).searchParams.has('shop')) {
    home.enterShop();
    if (player && state.nick) await countVisit();
  } else if (home) await home.load();
  if ((!player || (lastFeed !== null && !state.nick)) && (!home?.current || home.current.mine)) askNick();
  if (home) $('tab-gacha').addEventListener('click', () => { if (!home.shop && !home.current?.mine) void home.goOwn(); });
  setInterval(poll, POLL_MS);
  document.addEventListener('visibilitychange', poll);
  if (home) addEventListener('focus', poll); // 관리자 홈 창에서 뽑고 돌아오면 솔방울을 바로 고쳐 적는다
  addEventListener('storage', (event) => { if (event.key === PULLED) void poll(); });
}

$('tab-gacha').onclick = () => show('gacha');
$('tab-dex').onclick = () => show('dex');
if ($('tab-wish')) {
  $('tab-wish').onclick = () => show('wish');
  $('wish-form').onsubmit = sendWish;
}
$('dex-have').onchange = $('dex-sort').onchange = $('dex-search').oninput = renderDex;
$('dialog').addEventListener('close', clearReveal);
$('dialog').addEventListener('cancel', clearReveal);
function renderSoundSetting() {
  $('sound-toggle').hidden = !sounds.available;
  const label = GAME.song ? '효과음' : '소리';
  $('sound-toggle').textContent = `${label} ${sounds.enabled ? '켜짐' : '꺼짐'}`;
  $('sound-toggle').setAttribute('aria-pressed', String(sounds.enabled));
}
$('sound-toggle').onclick = () => { sounds.setEnabled(!sounds.enabled); renderSoundSetting(); };
renderSoundSetting();
if (!home) renderMoods();
if (GAME.votes) $('dex-sort').add(new Option('좋아요순', 'likes'));
start();
