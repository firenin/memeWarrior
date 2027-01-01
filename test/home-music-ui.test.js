import test from 'node:test';
import assert from 'node:assert/strict';
import { createHomeMusic, songChoice } from '../home-music.js';

function dom(t) {
  const prior = Object.getOwnPropertyDescriptor(globalThis, 'document');
  class Element {
    constructor(tag) { this.tagName = tag; this.children = []; this.className = ''; this.value = ''; this.attributes = {}; this.style = {}; this.dataset = {}; this.disabled = false; }
    set textContent(value) { this.text = value; this.children = []; }
    get textContent() { return [this.text ?? '', ...this.children.map((child) => child.textContent ?? child)].join(''); }
    append(...children) { this.children.push(...children); }
    replaceChildren(...children) { this.text = ''; this.children = children; }
    setAttribute(key, value) { this.attributes[key] = String(value); }
    removeAttribute(key) { delete this.attributes[key]; }
    focus() {}
    querySelectorAll(selector) {
      const match = (element) => selector.startsWith('.') ? element.className.split(' ').includes(selector.slice(1)) : element.tagName === selector;
      return this.children.filter((child) => typeof child === 'object').flatMap((child) => [...(match(child) ? [child] : []), ...child.querySelectorAll(selector)]);
    }
    querySelector(selector) { return this.querySelectorAll(selector)[0] ?? null; }
  }
  const document = { createElement: (tag) => new Element(tag) };
  Object.defineProperty(globalThis, 'document', { configurable: true, value: document });
  t.after(() => { if (prior) Object.defineProperty(globalThis, 'document', prior); else delete globalThis.document; });
  return document.createElement('main');
}
const songs = [{ id: 'a', name: '대표곡', by: '가수 A' }, { id: 'b', name: '답곡', by: '가수 B' }];
const home = { public_id: 'owner', mine: true, music: { card: 'a', memory: '수학여행' }, notes: { items: [], next: null } };
const button = (host, text) => host.querySelectorAll('button').find((node) => node.textContent === text);

test('대표곡은 자동으로 재생하지 않고, 사용자 선택으로 기존 플레이어에 전달한다', (t) => {
  const host = dom(t), played = [];
  const ui = createHomeMusic({ host, getHome: () => home, getPlayer: () => 'player', getSongs: () => songs, onPlay: (song) => played.push(song) });
  ui.render(home);
  assert.equal(played.length, 0);
  host.querySelector('.home-song-link').onclick();
  assert.deepEqual(played, [songs[0]]);
  assert.match(host.querySelector('.home-song-memory').textContent, /수학여행/);
  ui.enterShop(); assert.equal(ui.section.hidden, true);
});

test('노래 검색은 선택 중인 곡을 잃지 않고 가수·제목으로 좁힌다', (t) => {
  dom(t); let selected;
  const choice = songChoice({ songs, value: 'a', onChange: (id) => { selected = id; } });
  const input = choice.querySelector('input'), select = choice.querySelector('select');
  input.value = '가수 b'; input.oninput();
  assert.equal(select.value, 'a');
  assert.deepEqual(select.children.map((option) => option.value), ['', 'a', 'b']);
  select.value = 'b'; select.onchange(); assert.equal(selected, 'b');
  input.value = '없는 검색어'; input.oninput();
  assert.deepEqual(select.children.map((option) => option.value), ['', 'b']);
});

test('답곡을 보내는 중 다른 홈으로 이동해도 늦은 응답이 새 홈을 덮어쓰지 않는다', async (t) => {
  const host = dom(t); let current = { ...home, notes: { items: [{ n: 9, nick: '친구', at: 1, card: 'b', message: '너 생각나서', author_home: 'friend', can_reply: true }], next: null } }, reloads = 0, posts = 0, finish;
  const oldFetch = globalThis.fetch;
  globalThis.fetch = () => { posts++; return new Promise((resolve) => { finish = () => resolve({ ok: true, json: async () => ({ ok: true }) }); }); };
  t.after(() => { globalThis.fetch = oldFetch; });
  const ui = createHomeMusic({ host, getHome: () => current, getPlayer: () => 'player', getSongs: () => songs, onReload: async () => { reloads++; }, onVisit: async (id) => { current = { ...home, public_id: id, mine: false }; ui.render(current); return true; } });
  ui.render(current); await button(host, '답곡 두고 오기').onclick();
  assert.match(host.querySelector('.home-note-form').textContent, /친구님에게 답곡 보내기/);
  const form = host.querySelector('.home-note-form'), text = form.querySelector('textarea'); text.value = '내 답곡'; text.oninput();
  const pending = form.onsubmit({ preventDefault() {} });
  await form.onsubmit({ preventDefault() {} }); assert.equal(posts, 1);
  current = { ...home, public_id: 'another', music: { card: 'b', memory: '다른 홈의 추억' } }; ui.render(current);
  finish(); await pending;
  assert.equal(reloads, 0); assert.equal(host.querySelector('.home-song-memory').textContent, '다른 홈의 추억');
});

test('글 전송 실패 시 입력을 보존하고 다시 보낼 수 있다', async (t) => {
  const host = dom(t), oldFetch = globalThis.fetch;
  globalThis.fetch = async () => ({ ok: false, json: async () => ({ error: 'failed' }) }); t.after(() => { globalThis.fetch = oldFetch; });
  const ui = createHomeMusic({ host, getHome: () => home, getPlayer: () => 'player', getSongs: () => songs }); ui.render(home);
  const form = host.querySelector('.home-note-form'), text = form.querySelector('textarea'); text.value = '안 지워졌으면 하는 글'; text.oninput();
  await form.onsubmit({ preventDefault() {} });
  assert.equal(text.value, '안 지워졌으면 하는 글'); assert.equal(button(form, '두고 가기').disabled, false);
  assert.match(form.querySelector('.home-note-status').textContent, /남기지 못했어요/);
});

test('미니홈피 대표곡 옆에 현재 지정 인원을 작게 표시한다', (t) => {
  const host = dom(t);
  const ui = createHomeMusic({ host, getHome: () => home, getPlayer: () => 'player', getSongs: () => songs });
  ui.render({ ...home, music: { ...home.music, featured: 12 } });
  const label = host.querySelector('.song-featured-count');
  assert.equal(label.textContent, '대표곡 12명'); assert.equal(label.dataset.featuredSong, 'a');
  ui.render({ ...home, music: { ...home.music, featured: 1 } });
  assert.equal(host.querySelector('.song-featured-count').textContent, '대표곡 1명');
});
