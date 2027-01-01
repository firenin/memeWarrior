import test from 'node:test';
import assert from 'node:assert/strict';
import { GAME } from '../games/song/game.js';

const media = Object.getOwnPropertyDescriptor(globalThis, 'matchMedia');
Object.defineProperty(globalThis, 'matchMedia', { configurable: true, value: () => ({ matches: false, addEventListener() {} }) });
const { profile } = await import('../home-editor.js');
if (media) Object.defineProperty(globalThis, 'matchMedia', media); else delete globalThis.matchMedia;

// 편집창에서 사용하는 DOM만 제공한다. 실제 프로필 편집 함수를 열고 입력·탭·저장을 실행한다.
function page(t) {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'document');
  const document = { activeElement: null };
  class Element {
    constructor(tag) { this.tagName = tag; this.children = []; this.dataset = {}; this.style = {}; this.attributes = {}; this.className = ''; this.value = ''; this.classList = { toggle() {} }; }
    set textContent(value) { this.text = value; this.children = []; }
    get textContent() { return [this.text ?? '', ...this.children.map((child) => child.textContent ?? child)].join(''); }
    append(...children) { for (const child of children) { if (typeof child === 'object') child.parent = this; this.children.push(child); } }
    replaceChildren(...children) { this.children = []; this.append(...children); }
    setAttribute(name, value) { this.attributes[name] = String(value); }
    getAttribute(name) { return this.attributes[name] ?? null; }
    addEventListener() {}
    focus() { document.activeElement = this; }
    showModal() { this.open = true; }
    close() { this.open = false; this.onclose?.(); }
    remove() { if (this.parent) this.parent.children = this.parent.children.filter((child) => child !== this); }
    querySelectorAll(selector) {
      const parts = selector.split(' '), matches = (element, part) => part.startsWith('.') ? element.className.split(' ').includes(part.slice(1)) : part.startsWith('[name=') ? element.name === part.slice(7, -2) : element.tagName === part;
      const all = (element) => element.children.filter((child) => typeof child === 'object').flatMap((child) => [child, ...all(child)]);
      if (parts.length === 1) return all(this).filter((element) => matches(element, parts[0]));
      return all(this).filter((element) => matches(element, parts[0])).flatMap((element) => element.querySelectorAll(parts.slice(1).join(' ')));
    }
    querySelector(selector) { return this.querySelectorAll(selector)[0] ?? null; }
  }
  document.createElement = (tag) => new Element(tag);
  document.createElementNS = (_namespace, tag) => new Element(tag);
  document.body = new Element('body');
  Object.defineProperty(globalThis, 'document', { configurable: true, value: document });
  t.after(() => { if (previous) Object.defineProperty(globalThis, 'document', previous); else delete globalThis.document; });
  return document;
}
const home = { public_id: 'home', title: '내 방', subtitle: '놀다 가', intro: '원래 자기소개', sign: '원래 인사말', cover: 0, note: '', mood: '', accent: '#54939d', photo: null };

test('프로필 편집을 열면 자기소개·인사말 입력란이 먼저 보이고 함께 저장된다', async (t) => {
  const document = page(t); let saved;
  profile({ home, moods: GAME.moods, save: async (body) => { saved = body; }, sendPhoto: () => assert.fail('사진은 바꾸지 않았다') });
  const dialog = document.body.querySelector('dialog'), intro = dialog.querySelector('[name="intro"]'), sign = dialog.querySelector('[name="sign"]');
  assert.ok(dialog.open && intro && sign);
  assert.equal(intro.value, home.intro); assert.equal(sign.value, home.sign);
  intro.value = '첫째 줄\n둘째 줄'; intro.oninput(); sign.value = '반가워'; sign.oninput();
  const tabs = dialog.querySelector('.deco-tabs').children;
  tabs.find((button) => button.dataset.tab === 'look').onclick();
  tabs.find((button) => button.dataset.tab === 'words').onclick();
  assert.equal(dialog.querySelector('[name="intro"]').value, intro.value);
  await dialog.querySelectorAll('button').find((button) => button.textContent === '저장하기').onclick();
  assert.deepEqual(saved.profile, { title: home.title, subtitle: home.subtitle, intro: intro.value, sign: sign.value, cover: home.cover, note: home.note, mood: home.mood, accent: home.accent });
  assert.equal(document.body.querySelector('dialog'), null);
});

for (const field of ['intro', 'sign']) test(`${field} 바로가기는 해당 입력란에 초점을 맞춘다`, (t) => {
  const document = page(t);
  profile({ home, moods: GAME.moods, tab: 'words', field, save: () => assert.fail('취소하면 저장하지 않는다') });
  assert.equal(document.activeElement.name, field);
  const dialog = document.body.querySelector('dialog');
  dialog.querySelectorAll('button').find((button) => button.textContent === '취소').onclick();
  assert.equal(document.body.querySelector('dialog'), null);
});

test('대표곡과 추억도 프로필 편집 안에서 고르고 탭을 바꿔도 함께 저장된다', async (t) => {
  const document = page(t); let saved;
  profile({ home: { ...home, music: { card: 'a', memory: '원래 추억' } }, moods: GAME.moods, getSongs: () => [{ id: 'a', name: '노래 A', by: '가수' }, { id: 'b', name: '노래 B', by: '가수' }], save: async (body) => { saved = body; } });
  const dialog = document.body.querySelector('dialog'), tabs = dialog.querySelector('.deco-tabs').children;
  const openMusic = () => tabs.find((button) => button.dataset.tab === 'music').onclick();
  openMusic();
  const select = dialog.querySelector('select'); select.value = 'b'; select.onchange();
  const memory = dialog.querySelector('[name="memory"]'); memory.value = '수학여행에서 같이 부르던 노래'; memory.oninput();
  tabs.find((button) => button.dataset.tab === 'words').onclick(); openMusic();
  assert.equal(dialog.querySelector('[name="memory"]').value, memory.value);
  await dialog.querySelectorAll('button').find((button) => button.textContent === '저장하기').onclick();
  assert.deepEqual(saved.music, { card: 'b', memory: memory.value });
  assert.equal(saved.profile.intro, home.intro);
});
