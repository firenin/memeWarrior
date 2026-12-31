import { GAME } from './game.js';
import { createSongPlayer } from './song-player.js';

const KEY = 'warrior-admin';
const $ = (id) => document.getElementById(id);
let key = localStorage.getItem(KEY) ?? '', busy = false, drawnTo = '';
document.title = $('title').textContent = `${GAME.title} 관리자`;

function el(tag, text = '', className = '') {
  const node = document.createElement(tag);
  node.textContent = text;
  node.className = className;
  return node;
}
// 앨범 게임의 관리 화면도 미니홈피와 같은 종이·책갈피 틀을 쓴다.
if (GAME.song) {
  document.body.classList.add('song-admin');
  const heading = el('div', '', 'admin-heading'), title = $('title');
  title.before(heading);
  heading.append(el('span', '솔솔노래 관리 노트', 'admin-eyebrow'), title, el('p', '우리의 음악앨범을 함께 돌보는 공간.', 'admin-lead'));
  const tools = el('div', '', 'admin-tools'), back = el('a', '방울레코드로');
  back.href = '/?shop';
  tools.append(back, $('logout')); document.querySelector('header').append(tools);
  const skin = el('link'); skin.rel = 'stylesheet'; skin.href = '/cards.css'; document.head.append(skin);
  $('light-player').classList.add('music-host');
}
const when = (at) => (at ? new Date(at * 1000).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }) : '-');
const say = (text) => { $('message').textContent = text; };

// 탭: 이 게임에 있는 일만 보인다. 보던 탭은 주소(#)에 남아 새로고침해도 이어진다
const TABS = { tickets: true, wishes: Boolean(GAME.wishes), lights: Boolean(GAME.song), photos: Boolean(GAME.moods), players: true };
// 솔솔노래에서는 뽑기권을 '알'이라고 부른다(game.js의 ticket)
const [TICKET, TICKET_UNIT] = GAME.ticket ?? ['뽑기권', '장'];
if (GAME.ticket) for (const n of document.querySelectorAll('option, th, label, h2, h3, p, button')) for (const t of n.childNodes) if (t.nodeType === 3) t.data = t.data.replaceAll('뽑기권', TICKET);
$('tab-tickets').dataset.name = GAME.moods ? `${TICKET}·솔방울` : TICKET;
const names = Object.keys(TABS).filter((name) => TABS[name]), tabs = {};
const TAB_HINTS = { tickets: '충전 요청 · 선물', wishes: '신청곡 확인', lights: '곡 시작 지점', photos: '신고된 사진', players: '보유 현황' };
for (const name of Object.keys(TABS)) $(`tab-${name}`).hidden = true;
for (const name of names) {
  const button = el('button'), page = $(`tab-${name}`);
  button.type = 'button'; button.id = `to-${name}`; button.append(page.dataset.name, el('span', '', 'badge'));
  if (GAME.song) button.append(el('small', TAB_HINTS[name], 'tab-description'));
  button.setAttribute('role', 'tab'); button.setAttribute('aria-controls', page.id);
  page.setAttribute('role', 'tabpanel'); page.setAttribute('aria-labelledby', button.id);
  button.onclick = () => { say(''); open(name); };
  button.onkeydown = (event) => { const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key]; if (step) { event.preventDefault(); const next = names[(names.indexOf(name) + step + names.length) % names.length]; tabs[next].click(); tabs[next].focus(); } };
  tabs[name] = button; $('tabs').append(button);
}
function open(name) {
  for (const other of names) { const on = other === name; $(`tab-${other}`).hidden = !on; tabs[other].setAttribute('aria-selected', String(on)); tabs[other].tabIndex = on ? 0 : -1; }
  if (name !== 'lights') lights?.stop(); // 안 보이는 곳에서 노래가 나오지 않게 한다
  history.replaceState(null, '', `#${name}`);
  if (GAME.song) requestAnimationFrame(revealTab);
}
function revealTab() {
  const nav = $('tabs'), selected = nav.querySelector('[aria-selected="true"]');
  if (selected && nav.scrollWidth > nav.clientWidth) nav.scrollLeft = selected.offsetLeft - (nav.clientWidth - selected.offsetWidth) / 2;
}
if (GAME.song) matchMedia('(max-width: 760px)').addEventListener('change', revealTab);
const badge = (name, count, word) => { if (!tabs[name]) return; const n = tabs[name].querySelector('.badge'); n.textContent = count || ''; n.setAttribute('aria-label', count ? `${word} ${count}` : ''); };

async function call(body) {
  const response = await fetch('/api/admin', { method: body ? 'POST' : 'GET', body: body && JSON.stringify(body), headers: { 'X-Admin': key }, signal: AbortSignal.timeout(8000) });
  const data = await response.json();
  if (!response.ok) throw Object.assign(new Error(data.error), { status: response.status });
  return data;
}
function lock(text) {
  key = '';
  localStorage.removeItem(KEY);
  $('panel').hidden = $('logout').hidden = true; lights?.stop();
  $('login').hidden = false;
  say(text);
}
async function run(body, done = '') {
  if (busy) return false;
  busy = true;
  try { draw(await call(body)); if (done) say(done); return true; }
  catch (error) {
    if (error.status === 401) lock('비밀번호가 맞지 않아요.');
    else say(error.status === 503 ? '서버에 관리자 비밀번호가 아직 없어요.' : error.status === 404 ? '그 닉네임을 찾지 못했어요.' : '처리하지 못했어요. 잠시 뒤 다시 해 주세요.');
    return false;
  } finally { busy = false; }
}

function requestNode(r) {
  const item = el('li');
  item.append(el('b', r.nick), el('time', when(r.at)), el('div', r.message || '(메시지 없음)'));
  if (r.status) item.append(el('div', r.status === 'ok' ? `${r.given}${TICKET_UNIT} 보냄` : '거절함'));
  else {
    const answers = el('div', '', 'answers');
    for (const [label, amount] of [[`10${TICKET_UNIT} 주기`, 10], [`30${TICKET_UNIT} 주기`, 30], ['거절', 0]]) {
      const button = el('button', label);
      button.onclick = () => run({ answer: r.n, amount }, amount ? `${r.nick} 님에게 ${amount}장을 보냈어요.` : `${r.nick} 님의 요청을 거절했어요.`);
      answers.append(button);
    }
    item.append(answers);
  }
  return item;
}
// 상태만 바꾼다. 카드를 넣는 일은 따로 한다
function wishNode(w) {
  const item = el('li'), answers = el('div', '', 'answers');
  item.append(el('b', `${w.title} - ${w.artist}`), el('time', `${w.nick} · ${when(w.at)}`));
  if (w.memo) item.append(el('div', w.memo));
  for (const [label, status] of w.status === 'wait' ? [['추가했어요', 'ok'], ['추가하지 않기', 'no']] : [['되돌리기', 'wait']]) {
    const button = el('button', label);
    button.onclick = () => run({ wish: w.n, status }, `${w.title}: ${status === 'ok' ? '추가함' : status === 'no' ? '추가하지 않음' : '다시 확인 중'}으로 표시했어요.`);
    answers.append(button);
  }
  if (w.status !== 'wait') item.append(el('div', w.status === 'ok' ? '추가함' : '추가하지 않음'));
  item.append(answers);
  return item;
}
// 신고된 사진만 온다. 신고가 많은 것부터 보인다
let drawnPhotos = '';
function drawPhotos(photos) {
  const now = JSON.stringify(photos);
  $('photo-count').textContent = `(${photos.length})`;
  badge('photos', photos.length, '신고된 사진');
  if (now === drawnPhotos) return; // 15초마다 새로 읽어도 사진을 다시 받지 않는다
  drawnPhotos = now;
  $('photos').replaceChildren(...(photos.length ? photos.map((p) => {
    const item = el('li', '', 'photo'), image = el('img'), info = el('div'), button = el('button', '사진 지우기');
    image.src = `/api/photo?home=${p.home}&v=${p.version}`; image.alt = `${p.nick} 님의 프로필 사진`; image.loading = 'lazy';
    button.onclick = () => { if (confirm(`${p.nick} 님의 사진을 지울까요?`)) run({ photo: p.version }, `${p.nick} 님의 사진을 지웠어요.`); };
    info.append(el('b', p.nick), el('time', when(p.at)), el('div', `신고 ${p.reports}번`), button);
    item.append(image, info);
    return item;
  }) : [el('li', '신고된 사진이 없어요.', 'none')]));
}
function draw({ waiting, done, players, wishes, photos }) {
  drawPhotos(photos); void loadLights();
  const asked = wishes.filter((w) => w.status === 'wait'), settledWishes = wishes.filter((w) => w.status !== 'wait');
  badge('wishes', asked.length, '기다리는 요청'); badge('tickets', waiting.length, '기다리는 요청');
  $('wishes').replaceChildren(...(asked.length ? asked.map(wishNode) : [el('li', '기다리는 요청이 없어요.', 'none')]));
  $('wishes-done').replaceChildren(...(settledWishes.length ? settledWishes.map(wishNode) : [el('li', '아직 없어요.', 'none')]));
  $('login').hidden = true;
  const entering = $('panel').hidden;
  $('panel').hidden = $('logout').hidden = false;
  if (GAME.song && entering) requestAnimationFrame(revealTab);
  $('waiting').replaceChildren(...(waiting.length ? waiting.map(requestNode) : [el('li', '기다리는 요청이 없어요.', 'none')]));
  $('done').replaceChildren(...(done.length ? done.map(requestNode) : [el('li', '아직 없어요.', 'none')]));
  const total = GAME.moods ? Object.values(GAME.moods.goods.KINDS).reduce((sum, { items }) => sum + items.length, 0) : 0;
  $('items-head').hidden = $('cones-head').hidden = !total;
  $('player-count').textContent = `(${players.length})`;
  $('players').replaceChildren(...players.map((p) => {
    const row = el('tr');
    row.append(...[p.nick, p.tickets, ...(total ? [p.cones] : []), p.kinds, p.pulls, when(p.seen)].map((text) => el('td', text)));
    if (total) {
      const cell = el('td', p.items >= total ? '모두 열림' : `${p.items}/${total} `);
      if (p.items < total) {
        const button = el('button', '모두 열기', 'unlock');
        button.setAttribute('aria-label', `${p.nick} 님의 아이템 모두 열기`);
        button.onclick = () => { if (confirm(`${p.nick} 님에게 꾸미기 아이템을 모두 열어 줄까요?`)) run({ unlock: p.nick }, `${p.nick} 님의 아이템을 모두 열었어요.`); };
        cell.append(button);
      }
      row.append(cell);
    }
    return row;
  }));
  // 고르는 중에 목록이 바뀌지 않도록 유저가 달라졌을 때만 다시 채운다
  const nicks = players.map((p) => p.nick).sort((a, b) => a.localeCompare(b, 'ko'));
  if (drawnTo === nicks.join()) return;
  drawnTo = nicks.join();
  const before = $('gift-to').value;
  $('gift-to').replaceChildren(new Option('전체 유저', ''), ...nicks.map((name) => new Option(name, name)));
  if (nicks.includes(before)) $('gift-to').value = before;
}

// 하이라이트를 아직 확인하지 않은 노래를 등급마다 차례로 듣는다. 값이 아예 없는 곡부터 나온다
let songs = null, settled = {};
const undone = (rank) => songs.filter((c) => c.rank === rank && !c.sure && !(c.id in settled)).sort((a, b) => (a.start !== undefined) - (b.start !== undefined));
function drawLights() {
  $('light-count').textContent = `(${Object.keys(settled).length}곡 정함)`;
  $('lights').replaceChildren(...['S', 'A', 'B', 'C', 'D'].map((rank) => {
    const left = undone(rank), button = el('button', `${rank} 남은 곡 ${left.length}`);
    button.disabled = !left.length; button.onclick = () => void lights.play(left, null, { ordered: true });
    return button;
  }));
}
const lights = GAME.song ? createSongPlayer({
  host: $('light-player'), getLibrary: () => [], onPick: async (card, at) => {
    const response = await fetch('/api/highlight', { method: 'POST', headers: { 'X-Admin': key }, body: JSON.stringify({ card: card.id, at }), signal: AbortSignal.timeout(8000) });
    if (!response.ok) throw new Error((await response.json()).error);
    settled[card.id] = card.start = at; drawLights();
    setTimeout(() => lights.next(), 700);
    return '저장했어요.';
  },
}) : null;
async function loadLights() {
  if (!lights || songs) return;
  songs = [];
  try {
    const [cards, now] = await Promise.all(['/data/memes.json', '/api/highlight'].map(async (path) => { const response = await fetch(path); if (!response.ok) throw new Error(path); return response.json(); }));
    songs = cards.cards; settled = now.starts; drawLights();
  } catch (error) { console.error(error); songs = null; }
}

$('login').onsubmit = async (event) => {
  event.preventDefault();
  key = $('key').value.trim();
  if (!/^[!-~]+$/.test(key)) return lock('비밀번호가 맞지 않아요.'); // 한글 등은 헤더에 실어 보낼 수 없다
  if (await run()) { localStorage.setItem(KEY, key); $('key').value = ''; say(''); }
};
$('logout').onclick = () => lock('로그아웃했어요.');
$('gift-what').hidden = !GAME.moods;
$('gift-kind').onchange = () => { $('gift-amount').max = $('gift-kind').value === 'cones' ? 10000 : 100; };
$('gift').onsubmit = (event) => {
  event.preventDefault();
  const nick = $('gift-to').value, amount = Number($('gift-amount').value), cones = GAME.moods && $('gift-kind').value === 'cones', what = cones ? `솔방울 ${amount}개` : `${TICKET} ${amount}${TICKET_UNIT}`;
  if (!nick && !confirm(`모든 유저에게 ${what}씩 보낼까요?`)) return;
  run({ ...(nick ? { nick } : { all: true }), ...(cones && { cones }), amount }, `${nick ? `${nick} 님` : '모든 유저'}에게 ${what}${cones ? '를' : '을'} 보냈어요.`);
};
open(names.includes(location.hash.slice(1)) ? location.hash.slice(1) : names[0]);
if (key) run(); else lock('');
setInterval(() => { if (key && !document.hidden && !$('panel').hidden) run(); }, 15000);
