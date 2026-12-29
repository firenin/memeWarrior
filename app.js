import { RANKS, RATES, pull, addCard, dailyCard, kstDate, parseSave, emptySave } from './core.js';

const KEY = 'memeverse-v2';
const $ = (id) => document.getElementById(id);
let cards = [], save = emptySave(), stats = null;

function el(tag, className = '', text = '') {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}

function store(next) {
  save = next;
  try { localStorage.setItem(KEY, JSON.stringify(save)); }
  catch { $('error').textContent = '이 브라우저에는 기록을 저장할 수 없어요. 창을 닫으면 카드가 사라집니다.'; }
  render();
}

// ── 전체 통계: 실패해도 게임은 그대로 된다 ──
const COUNTED_KEY = 'memewarrior-counted'; // 이미 '가진 사람'으로 집계된 카드. 기록을 초기화해도 남겨 중복 집계를 막는다
let sending = Promise.resolve();

function readCounted() {
  try { const list = JSON.parse(localStorage.getItem(COUNTED_KEY)); return Array.isArray(list) ? list : []; } catch { return []; }
}

async function callStats(options) {
  const response = await fetch('api/stats', { ...options, signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  stats = await response.json();
  renderStats();
}

// 뽑은 카드를 알린다. 순서대로 보내야 같은 카드가 두 번 집계되지 않는다.
function report(drawn = []) {
  const pulled = {};
  for (const { id } of drawn) pulled[id] = (pulled[id] ?? 0) + 1;
  const owned = Object.keys(save.owned);
  sending = sending.then(async () => {
    const counted = readCounted();
    const owners = owned.filter((id) => !counted.includes(id));
    if (!drawn.length && !owners.length) return callStats();
    await callStats({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pulled, owners, player: !counted.length }) });
    localStorage.setItem(COUNTED_KEY, JSON.stringify([...counted, ...owners]));
  }).catch((error) => console.warn('통계를 불러오지 못했어요', error));
}

const ownersOf = (card) => {
  const count = stats?.cards.find((c) => c.id === card.id)?.owners;
  return count ? `지금까지 ${count.toLocaleString()}명이 이 카드를 가졌어요.` : '';
};

function renderStats() {
  $('stats').hidden = !stats.players;
  $('stats-total').textContent = `${stats.players.toLocaleString()}명이 ${stats.pulls.toLocaleString()}장을 뽑았어요. 가장 많이 나온 카드예요.`;
  const top = stats.cards.filter((c) => c.pulls).sort((a, b) => b.pulls - a.pulls).slice(0, 5);
  $('stats-list').replaceChildren(...top.map((row) => {
    const card = cards.find((c) => c.id === row.id);
    const item = el('li');
    const bar = el('i', card?.rank);
    bar.style.width = `${row.pulls / top[0].pulls * 100}%`;
    item.append(el('b', '', card?.name ?? row.id), el('span', '', `${row.pulls.toLocaleString()}장, ${row.owners.toLocaleString()}명`), bar);
    return item;
  }));
}

function cardNode(card, { tag = '', as = 'div' } = {}) {
  const node = el(as, `card ${card.rank}`);
  const pic = el('span', 'pic');
  const photo = el('img', card.vertical ? 'vertical' : '');
  photo.src = `https://i.ytimg.com/vi/${card.video}/maxresdefault.jpg`;
  photo.alt = '';
  photo.draggable = false;
  if (!card.vertical) photo.style.objectPosition = `${card.focus}% 50%`;
  photo.onerror = () => photo.remove(); // 원본이 사라지면 등급 색만 남는다
  pic.append(photo);
  pic.append(el('span', 'rank', card.rank));
  if (tag) pic.append(el('span', 'tag', tag));
  const text = el('span', 'text');
  text.append(el('b', '', card.name), el('span', 'peak', `${card.peak.replace('-0', '년 ').replace('-', '년 ')}월 화제`), el('span', 'about', card.about));
  node.append(pic, text);
  return node;
}

function openDialog(nodes, actions) {
  $('dialog-body').replaceChildren(...nodes);
  $('dialog-actions').replaceChildren(...actions.map(([label, run]) => {
    const button = el('button', '', label);
    button.onclick = () => run(button);
    return button;
  }));
  if (!$('dialog').open) $('dialog').showModal();
  $('dialog').scrollTop = 0;
  $('dialog-actions').firstChild.focus({ preventScroll: true });
}
const close = ['닫기', () => $('dialog').close()];
const tagOf = ({ isNew }) => (isNew ? '새 카드' : '중복');

async function share(card, button) {
  const text = `[${card.rank}] ${card.name}\n${card.about}\nmemeWarrior에서 뽑음`;
  const url = location.origin + location.pathname;
  try {
    if (navigator.share) await navigator.share({ text, url });
    else { await navigator.clipboard.writeText(`${text}\n${url}`); button.textContent = '복사했어요'; }
  } catch (error) {
    if (error.name !== 'AbortError') button.textContent = '공유하지 못했어요';
  }
}

function showOne(card, { tag = '', caption = '', before = [], reveal = true } = {}) {
  const box = el('div', reveal ? 'single reveal' : 'single');
  box.append(cardNode(card, { tag }));
  openDialog([box, el('p', 'caption', [caption, `사진 출처: 유튜브 ${card.credit}`].filter(Boolean).join(' '))], [
    ...before,
    ['원본 영상', () => window.open(`https://www.youtube.com/watch?v=${card.video}`, '_blank', 'noopener')],
    ['공유하기', (button) => share(card, button)],
    close,
  ]);
}

// 뒷면으로 쌓인 카드를 부채처럼 펼친 뒤 왼쪽부터 뒤집는다. 가리킨 카드는 살짝 올라오고, 누르면 크게 본다.
const DEAL = ['deck', 'open', 'flip', 'uncover'];
function fanNode(results, onOpen) {
  const fan = el('div', 'fan');
  const middle = (results.length - 1) / 2;
  let picked = -1, skipClick = false;
  const nodes = results.map((result, i) => {
    const node = cardNode(result.card, { tag: tagOf(result), as: 'button' });
    node.style.setProperty('--i', i);
    node.style.setProperty('--o', i - middle);
    node.addEventListener('focus', () => { if (node.matches(':focus-visible')) pick(i); });
    return node;
  });
  function pick(index) {
    picked = index;
    nodes.forEach((node, i) => node.classList.toggle('picked', i === index));
  }
  const dealing = () => fan.getAnimations({ subtree: true }).filter((a) => DEAL.includes(a.animationName));

  // 올라온 상태가 아니라 원래 놓인 자리로 판정해야 카드가 떨리지 않는다. 오른쪽 카드가 위에 있으므로 뒤에서부터 찾는다.
  function cardAt(event) {
    const box = fan.getBoundingClientRect();
    const { offsetWidth: w, offsetHeight: h, offsetLeft: left, offsetTop: top } = nodes[0];
    const style = getComputedStyle(fan);
    const step = parseFloat(style.getPropertyValue('--step')) * Math.PI / 180, pivot = parseFloat(style.getPropertyValue('--pivot'));
    const x = event.clientX - box.left - (left + w / 2), y = event.clientY - box.top - (top + h * pivot);
    return nodes.findLastIndex((_, i) => {
      const angle = -(i - middle) * step;
      const cx = x * Math.cos(angle) - y * Math.sin(angle), cy = x * Math.sin(angle) + y * Math.cos(angle);
      return Math.abs(cx) <= w / 2 && cy >= -pivot * h && cy <= (1 - pivot) * h;
    });
  }
  function follow(event) {
    if (dealing().length) return;
    const index = cardAt(event);
    if (index >= 0) pick(index);
  }
  fan.addEventListener('pointerdown', (event) => {
    const running = dealing();
    skipClick = running.length > 0;
    running.forEach((a) => a.finish()); // 펼치는 중에 누르면 연출을 건너뛴다
    if (event.target.hasPointerCapture(event.pointerId)) event.target.releasePointerCapture(event.pointerId);
    follow(event);
  });
  fan.addEventListener('pointermove', follow);
  fan.addEventListener('pointerleave', (event) => { if (event.pointerType === 'mouse') pick(-1); });
  fan.addEventListener('click', (event) => {
    if (event.detail === 0) pick(nodes.indexOf(event.target.closest('.card')));
    if (!skipClick && picked >= 0) { fan.classList.add('still'); onOpen(results[picked]); }
    skipClick = false;
  });
  fan.append(...nodes);
  return fan;
}

function doPull(count) {
  const out = pull(save, cards, count);
  store(out.save);
  report(out.results.map((r) => r.card));
  const again = [`${count}장 더 뽑기`, () => doPull(count)];
  if (count === 1) return showOne(out.results[0].card, { tag: tagOf(out.results[0]), before: [again] });
  const fresh = out.results.filter((r) => r.isNew).length;
  const caption = el('p', 'caption', `${fresh ? `새 카드 ${fresh}장이 나왔어요.` : '이번엔 모두 중복이에요.'} 카드를 누르면 크게 볼 수 있어요.`);
  const showFan = () => openDialog([fan, caption], [again, close]);
  const fan = fanNode(out.results, (result) => showOne(result.card, { tag: tagOf(result), before: [['돌아가기', showFan]], reveal: false }));
  showFan();
}

function doDaily() {
  const today = kstDate();
  const card = dailyCard(cards, today);
  const caption = '오늘은 모두가 이 카드를 받아요. 내일 새 카드가 나옵니다.';
  if (save.daily === today) return showOne(card, { caption });
  const added = addCard({ ...save, daily: today }, card);
  store(added.save);
  report();
  showOne(card, { tag: tagOf(added), caption });
}

function render() {
  $('progress').textContent = `${Object.keys(save.owned).length}/${cards.length}`;
  $('daily').textContent = save.daily === kstDate() ? '오늘의 카드 다시 보기' : '오늘의 카드 받기';
  $('dex').replaceChildren(...cards.map((card) => {
    const count = save.owned[card.id];
    if (count) {
      const node = cardNode(card, { as: 'button', tag: count > 1 ? `${count}장` : '' });
      node.onclick = () => showOne(card, { caption: ownersOf(card), reveal: false });
      return node;
    }
    const node = el('div', 'card locked');
    node.append(el('b', '', card.rank), el('span', '', card.name));
    return node;
  }));
}

function show(view) {
  for (const name of ['gacha', 'dex']) {
    $(`view-${name}`).hidden = name !== view;
    $(`tab-${name}`).toggleAttribute('aria-current', name === view);
    if (name === view) $(`tab-${name}`).setAttribute('aria-current', 'page');
  }
  scrollTo(0, 0);
}

function confirmReset() {
  openDialog([el('p', 'caption', '모은 카드가 모두 사라지고 되돌릴 수 없어요.')], [
    ['취소', () => $('dialog').close()],
    ['모두 지우기', () => { store(emptySave()); $('dialog').close(); }],
  ]);
}

async function start() {
  try {
    const response = await fetch('data/memes.json');
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    cards = data.cards;
    $('season').textContent = data.season;
  } catch (error) {
    console.error(error);
    $('error').textContent = '카드 목록을 불러오지 못했어요. 새로고침해 주세요.';
    return;
  }
  let text = null;
  try { text = localStorage.getItem(KEY); } catch { /* 저장소가 막혀 있어도 뽑기는 된다 */ }
  save = parseSave(text, cards);
  $('odds').textContent = `무료, 횟수 제한 없음. 확률 ${RANKS.map((r) => `${r} ${RATES[r]}%`).join(', ')}`;
  render();
  report();
  $('envelope').onclick = $('pull1').onclick = () => doPull(1);
  $('pull10').onclick = () => doPull(10);
  $('daily').onclick = doDaily;
  $('reset').onclick = confirmReset;
  for (const id of ['pull1', 'pull10', 'daily']) $(id).disabled = false;
  // 다른 탭에서 뽑은 기록을 덮어쓰지 않도록 맞춘다
  addEventListener('storage', (e) => { if (e.key === KEY || e.key === null) { save = parseSave(e.newValue, cards); render(); } });
}

$('tab-gacha').onclick = () => show('gacha');
$('tab-dex').onclick = () => show('dex');
start();
