import { GAME } from './game.js';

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
const when = (at) => (at ? new Date(at * 1000).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }) : '-');
const say = (text) => { $('message').textContent = text; };

async function call(body) {
  const response = await fetch('/api/admin', { method: body ? 'POST' : 'GET', body: body && JSON.stringify(body), headers: { 'X-Admin': key }, signal: AbortSignal.timeout(8000) });
  const data = await response.json();
  if (!response.ok) throw Object.assign(new Error(data.error), { status: response.status });
  return data;
}
function lock(text) {
  key = '';
  localStorage.removeItem(KEY);
  $('panel').hidden = $('logout').hidden = true;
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
  if (r.status) item.append(el('div', r.status === 'ok' ? `${r.given}장 보냄` : '거절함'));
  else {
    const answers = el('div', '', 'answers');
    for (const [label, amount] of [['10장 주기', 10], ['30장 주기', 30], ['거절', 0]]) {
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
function draw({ waiting, done, players, wishes }) {
  $('wish-box').hidden = !GAME.wishes;
  $('wish-count').textContent = `(${wishes.filter((w) => w.status === 'wait').length})`;
  $('wishes').replaceChildren(...(wishes.length ? wishes.map(wishNode) : [el('li', '아직 요청이 없어요.', 'none')]));
  $('login').hidden = true;
  $('panel').hidden = $('logout').hidden = false;
  $('waiting-count').textContent = `(${waiting.length})`;
  $('waiting').replaceChildren(...(waiting.length ? waiting.map(requestNode) : [el('li', '기다리는 요청이 없어요.', 'none')]));
  $('done').replaceChildren(...(done.length ? done.map(requestNode) : [el('li', '아직 없어요.', 'none')]));
  $('player-count').textContent = `(${players.length})`;
  $('players').replaceChildren(...players.map((p) => {
    const row = el('tr');
    row.append(...[p.nick, p.tickets, p.kinds, p.pulls, when(p.seen)].map((text) => el('td', text)));
    return row;
  }));
  // 고르는 중에 목록이 바뀌지 않도록 유저가 달라졌을 때만 다시 채운다
  const names = players.map((p) => p.nick).sort((a, b) => a.localeCompare(b, 'ko'));
  if (drawnTo === names.join()) return;
  drawnTo = names.join();
  const before = $('gift-to').value;
  $('gift-to').replaceChildren(new Option('전체 유저', ''), ...names.map((name) => new Option(name, name)));
  if (names.includes(before)) $('gift-to').value = before;
}

$('login').onsubmit = async (event) => {
  event.preventDefault();
  key = $('key').value.trim();
  if (!/^[!-~]+$/.test(key)) return lock('비밀번호가 맞지 않아요.'); // 한글 등은 헤더에 실어 보낼 수 없다
  if (await run()) { localStorage.setItem(KEY, key); $('key').value = ''; say(''); }
};
$('logout').onclick = () => lock('로그아웃했어요.');
$('gift').onsubmit = (event) => {
  event.preventDefault();
  const nick = $('gift-to').value, amount = Number($('gift-amount').value);
  if (!nick && !confirm(`모든 유저에게 ${amount}장씩 보낼까요?`)) return;
  run(nick ? { nick, amount } : { all: true, amount }, `${nick ? `${nick} 님` : '모든 유저'}에게 ${amount}장을 보냈어요.`);
};
if (key) run(); else lock('');
setInterval(() => { if (key && !document.hidden && !$('panel').hidden) run(); }, 15000);
