import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
const startup = app.slice(app.indexOf('async function start() {'), app.indexOf("\n$('tab-gacha').onclick"));
const deferred = () => { let resolve, reject; const promise = new Promise((yes, no) => { resolve = yes; reject = no; }); return { promise, resolve, reject }; };
const tick = () => new Promise(setImmediate);

function setup({ shop = true, homeEnabled = true } = {}) {
  const files = deferred(), state = deferred(), visits = deferred(), elements = new Map();
  const attributes = new Set(['data-home-loading', 'aria-busy']);
  const element = () => ({ textContent: '', disabled: true, addEventListener() {}, remove() { this.removed = true; } });
  const get = (id) => { if (!elements.has(id)) elements.set(id, element()); return elements.get(id); };
  const document = { documentElement: { removeAttribute: (name) => attributes.delete(name) }, body: { removeAttribute: (name) => attributes.delete(name) }, addEventListener() {} };
  let entered = false, visitRequested = false, legacyPull;
  const home = homeEnabled ? { current: null, enterShop() { entered = true; }, async load() {} } : null;
  const context = vm.createContext({
    document, URL, location: { href: shop ? 'https://game.test/?shop' : 'https://game.test/' },
    $: get, GAME: { song: homeEnabled }, home, KEY: 'test-player', OFFLINE: '접속 실패', POLL_MS: 30000,
    localStorage: { getItem: () => 'player', setItem() {} },
    console: { error() {} }, fetch: () => files.promise,
    files: [], cards: [], player: null, state: { nick: null }, lastFeed: null,
    apply(next) { context.state = next; }, call: () => state.promise,
    countVisit() { visitRequested = true; return visits.promise; },
    renderRecent() {}, render() {}, loadHighlights() {}, visited: () => '1', dayOf: () => 1,
    doPull() { legacyPull = true; }, doTen() {}, playSong() {}, library() {}, askAdmin() {}, askRestart() {}, askNick() {},
    setInterval() {}, addEventListener() {}, poll() {}, show() {},
  });
  vm.runInContext(startup, context);
  return { run: () => context.start(), files, state, visits, attributes, get, entered: () => entered, visitRequested: () => visitRequested, legacyPull: () => legacyPull };
}

test('관리자 홈은 카드·유저 정보·방문 집계가 모두 끝나기 전까지 초기 화면을 공개하지 않는다', async () => {
  const ui = setup(), pending = ui.run();
  assert.ok(ui.attributes.has('data-home-loading'));
  ui.files.resolve({ ok: true, json: async () => ({ cards: [] }) }); await tick();
  assert.ok(ui.attributes.has('data-home-loading'));
  ui.state.resolve({ nick: '주인', cards: [], visits: { today: 3, total: 8 } }); await tick();
  assert.ok(ui.entered() && ui.visitRequested());
  assert.ok(ui.attributes.has('data-home-loading'));
  assert.ok(!ui.get('home-loading').removed);
  ui.visits.resolve(); await pending;
  assert.ok(!ui.attributes.has('data-home-loading'));
  assert.ok(!ui.attributes.has('aria-busy'));
  assert.ok(ui.get('home-loading').removed);
});

test('초기 파일 로딩이 실패하면 로딩 표시를 걷고 오류를 보여 준다', async () => {
  const ui = setup(), pending = ui.run();
  ui.files.reject(new Error('network'));
  await pending;
  assert.match(ui.get('error').textContent, /카드 목록을 불러오지 못했어요/);
  assert.ok(ui.get('home-loading').removed && !ui.attributes.has('data-home-loading'));
});

test('미니홈피가 없는 게임은 기존 봉투 클릭으로 뽑기를 시작한다', async () => {
  const ui = setup({ shop: false, homeEnabled: false }), pending = ui.run();
  ui.files.resolve({ ok: true, json: async () => ({ cards: [] }) });
  ui.state.resolve({ nick: '주인', cards: [] });
  await pending;
  assert.equal(ui.get('envelope').onclick, ui.get('pull').onclick);
  ui.get('envelope').onclick();
  assert.ok(ui.legacyPull());
  assert.ok(!ui.entered() && !ui.visitRequested());
});

test('노래 게임 HTML에만 첫 표시 가림막을 넣고 예전 관리자 메인멘트는 남기지 않는다', () => {
  const page = JSON.parse(readFileSync(new URL('../games/song/page.json', import.meta.url), 'utf8'));
  assert.match(page.text['<html lang="ko">'], /data-home-loading/);
  assert.match(page.text['<body>'], /id="home-loading" role="status"/);
  assert.ok(page.css.some((rule) => rule.includes('html[data-home-loading]') && rule.includes('visibility: hidden')));
  assert.ok(!page.text['  <div class="actions">'].includes('늦으면 버리고 감'));
  const base = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const gif = readFileSync(new URL('../games/gif/page.json', import.meta.url), 'utf8');
  assert.ok(!base.includes('data-home-loading') && !gif.includes('data-home-loading'));
});
