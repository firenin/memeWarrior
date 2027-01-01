import { withObject } from './core.js';
import { DOT, dots, mascotView, performer, roomView, screen, sprite, BODY } from './pixel.js';
import { songChoice } from './home-music.js';

// 내 홈 꾸미기 화면 셋: 방, 캐릭터, 프로필. 따로 열고 따로 저장하며, 저장하기 전에는 홈이 바뀌지 않는다
const SVG = 'http://www.w3.org/2000/svg';
const node = (tag, text = '', cls = '') => { const n = document.createElement(tag); n.textContent = text; n.className = cls; if (tag === 'button') n.type = 'button'; return n; };
const picture = (box, art, cls = '') => { const s = document.createElementNS(SVG, 'svg'); s.setAttribute('viewBox', box); s.setAttribute('class', cls); s.innerHTML = art; return s; };
const swatch = ([color, name]) => { const b = node('button', '', 'deco-color'); b.style.background = color; b.title = name; b.setAttribute('aria-label', name); return b; };
const word = (entry) => node('button', entry.name ?? entry, 'deco-word');
const group = (title, cls = 'deco-row') => { const box = node('div', '', 'deco-group'), row = node('div', '', cls); row.setAttribute('role', 'group'); row.setAttribute('aria-label', title); box.append(node('h3', title), row); return { box, row }; };

// 세 화면의 공통 틀. body()는 저장할 값을 돌려준다
function frame(title, save, body) {
  const dialog = node('dialog', '', 'home-editor'), head = node('div', '', 'deco-head'), main = node('div', '', 'deco-main'), stage = node('div', '', 'deco-stage'), side = node('div', '', 'deco-side');
  const tabs = node('div', '', 'deco-tabs'), panel = node('div', '', 'deco-panel'), cancel = node('button', '취소'), done = node('button', '저장하기', 'primary'), status = node('p', '', 'deco-status'), shop = node('div', '', 'deco-shop');
  const ui = { dialog, stage, tabs, panel, status, shop, saveButton: done, dirty: false }; shop.hidden = true;
  dialog.setAttribute('aria-label', title); status.setAttribute('role', 'status');
  tabs.setAttribute('role', 'group'); tabs.setAttribute('aria-label', '종류');
  head.append(node('h2', title), cancel, done); side.append(tabs, panel, shop); main.append(stage, side); dialog.append(head, status, main);
  const leave = () => { if (!ui.dirty || confirm('저장하지 않고 닫을까요?')) dialog.close(); };
  cancel.onclick = leave;
  dialog.oncancel = (event) => { event.preventDefault(); leave(); };
  dialog.onclose = () => { dialog.remove(); ui.closed?.(); };
  done.onclick = async () => {
    status.textContent = ui.blocked?.() ?? ''; if (status.textContent) return;
    done.disabled = true;
    try { await save(body()); dialog.close(); }
    catch { status.textContent = '저장하지 못했어요. 글자 수와 내용을 확인하고 다시 눌러 주세요.'; }
    finally { done.disabled = false; }
  };
  // 탭: { 이름표: [제목, 내용을 만드는 함수] }
  ui.fill = (panels, after, first = Object.keys(panels)[0]) => {
    let now = '';
    const open = (key) => { now = key; for (const b of tabs.children) b.setAttribute('aria-pressed', String(b.dataset.tab === key)); panel.replaceChildren(...panels[key][1]()); panel.scrollTop = 0; after(); };
    for (const [key, [name]] of Object.entries(panels)) { const b = node('button', name); b.dataset.tab = key; b.onclick = () => open(key); tabs.append(b); }
    ui.refresh = () => { const at = panel.scrollTop; open(now); panel.scrollTop = at; };
    open(Object.hasOwn(panels, first) ? first : Object.keys(panels)[0]);
  };
  document.body.append(dialog); dialog.showModal();
  return ui;
}
const field = (ui, target, title, key, max, tag = 'input') => {
  const wrap = node('label', title), input = document.createElement(tag);
  input.name = key; input.maxLength = max; input.value = target[key];
  input.oninput = () => { target[key] = input.value; ui.dirty = true; };
  wrap.append(input);
  return wrap;
};

// 아직 없는 물건도 값과 함께 보이고 바로 입거나 놓아 볼 수 있다. 솔방울로 사기 전에는 저장되지 않는다
// part와 value()는 지금 꾸미는 것(방이나 캐릭터)과 그 값
const locker = ({ goods }, home, ui, buy, part, value) => {
  const locked = (id) => !goods.free(id) && !home.goods?.includes(id), unpaid = () => goods.used(part, value()).filter(locked), bar = ui.shop;
  const cone = (text, cls = '') => { const n = node('span', '', cls); n.innerHTML = goods.ICON; n.append(text); return n; };
  let shown = '', busy = false;
  const tally = () => {
    const list = unpaid(), have = home.cones ?? 0, key = `${have}|${list}`; if (key === shown || busy) return;
    shown = key; ui.status.textContent = '';
    if (!list.length) { bar.replaceChildren(node('span', '가진 솔방울'), cone(`${have}개`, 'deco-cones')); return; }
    const price = list.reduce((sum, id) => sum + goods.priceOf(id), 0), pay = node('button', '사기', 'primary');
    pay.disabled = price > have;
    pay.onclick = async () => {
      pay.disabled = busy = true; let failed = '';
      for (const id of list) try { const now = await buy(id); home.goods = now.goods; home.cones = now.cones; } catch (error) { failed = error.message === 'empty' ? '솔방울이 모자라요.' : '사지 못했어요. 잠시 뒤 다시 눌러 주세요.'; break; }
      busy = false; shown = ''; ui.refresh();
      ui.status.textContent = failed || (list.length > 1 ? `물건 ${list.length}개를 샀어요.` : `${withObject(goods.nameOf(list[0]))} 샀어요.`);
    };
    bar.replaceChildren(node('b', list.length > 1 ? `아직 없는 물건 ${list.length}개` : goods.nameOf(list[0])), cone(`${price}개`, 'deco-cones'), node('small', price > have ? `${price - have}개 모자라요` : `가진 솔방울 ${have}개`), pay);
  };
  bar.hidden = false;
  ui.blocked = () => { const names = unpaid().map(goods.nameOf); return names.length ? `아직 없는 물건이 있어 저장할 수 없어요: ${names.join(', ')}` : ''; };
  return {
    locked, tally,
    // '없음', 움짤을 보고 만든 춤과 2000년대 물건, 가진 것 차례다
    sort: (key, items) => Object.entries(items).sort(([a, x], [b, y]) => (b === 'none') - (a === 'none') || Boolean(y.gif) - Boolean(x.gif) || goods.y2k(`${key}:${b}`) - goods.y2k(`${key}:${a}`) || locked(`${key}:${a}`) - locked(`${key}:${b}`)),
    wire(button, id, use) { button.onclick = use; if (locked(id)) button.append(cone(goods.priceOf(id), 'deco-price')); },
  };
};
// 물건 그림. 미니미 물건은 지금 캐릭터에 입혀서, 방 물건은 그것만 보인다
const BOX = { hair: [8, -46, 184, 184], eyes: [50, 32, 100, 84], mouth: [50, 32, 100, 84], face: [50, 32, 100, 84], hat: [22, -76, 156, 180], top: [48, 84, 104, 80], bottom: [54, 122, 92, 66], shoes: [62, 146, 76, 44], hand: [44, 34, 140, 152], back: [12, 34, 176, 152], dance: [16, -30, 168, 216] };
const lookOf = ({ minimi }, me, key, id) => { const [x, y, a, b] = BOX[key], w = Math.round(a / DOT), h = Math.round(b / DOT); return dots(key === 'dance' ? minimi.still(me, id) : minimi.draw({ ...me, [key]: id, ...(key === 'hair' && { hairLength: 50 }) }), [x, y, w * DOT, h * DOT], w, h); };
const enlarge = (art, made, by) => { art.width = made.width * by; art.height = made.height * by; const pen = art.getContext('2d'); pen.imageSmoothingEnabled = false; pen.drawImage(made, 0, 0, art.width, art.height); };

// 솔방울 뽑기: 방울이가 기다리다가 나온 물건을 보여 준다
export function prize({ kind, moods, cones, spin, wear }) {
  const { goods } = moods, dialog = node('dialog', '', 'prize'), title = node('h2'), art = node('canvas', '', 'prize-art'), buddy = mascotView(moods.mascot), row = node('div', '', 'prize-actions');
  const again = node('button', ''), put = node('button', '바로 입기'), close = node('button', '닫기');
  title.setAttribute('role', 'status'); row.append(put, again, close); dialog.append(title, art, buddy.canvas, row);
  let won = null;
  async function run() {
    row.hidden = art.hidden = true; title.textContent = '두근두근...'; buddy.act('wait');
    try {
      const [{ item, home }] = await Promise.all([spin(), new Promise((done) => setTimeout(done, 1300))]), [key, id] = item.split(':');
      won = { key, id, home };
      enlarge(art, key === 'room' ? (await sprite(moods.decor, id, moods.decor.WALL[id] ? 1 : 0)).picture : await lookOf(moods, home.minimi, key, id), 3);
      title.textContent = goods.nameOf(item); art.hidden = false; buddy.act('cheer', 2600); buddy.act('rest');
    } catch (error) {
      won = null; buddy.act('sleep');
      title.textContent = { complete: `${goods.KINDS[kind].name}은 다 모았어요!`, empty: '솔방울이 모자라요' }[error.message] ?? '뽑지 못했어요. 잠시 뒤 다시 눌러 주세요.';
    }
    again.textContent = `한 번 더 (솔방울 ${goods.COST}/${cones()})`; again.hidden = !won || cones() < goods.COST;
    put.hidden = !won || won.key === 'room'; put.disabled = false; row.hidden = false; close.focus();
  }
  again.onclick = run;
  put.onclick = async () => { put.disabled = true; try { won.home = await wear({ ...won.home.minimi, [won.key]: won.id, ...(won.key === 'hair' && { hairLength: 50 }) }); title.textContent = `${withObject(goods.nameOf(`${won.key}:${won.id}`))} 입었어요`; put.hidden = true; } catch { put.disabled = false; title.textContent = '입히지 못했어요. 잠시 뒤 다시 눌러 주세요.'; } };
  close.onclick = () => dialog.close();
  dialog.oncancel = (event) => { if (row.hidden) event.preventDefault(); };
  dialog.onclose = () => { buddy.stop(); dialog.remove(); };
  document.body.append(dialog); dialog.showModal(); void run();
}

// 방 꾸미기: 가구를 하나씩 골라 방에 놓고 끌어서 옮긴다
export function room({ home, moods, save, buy, tab }) {
  const decor = moods.decor, { FLOOR, WALL } = decor, stageView = roomView({ decor, minimi: moods.minimi, cls: 'deco-room' }), view = stageView.canvas;
  const nameOf = (id) => (WALL[id] ?? FLOOR[id]).name;
  let room = structuredClone(home.decor), picked = null, drag = null;
  // 솔메이트: 자리와 숨기기만 바꾼다. 행동은 방문자가 정한다
  let pals = home.guests.map(({ home: id, nick, at, dance, hidden }) => ({ home: id, nick, at, dance, hidden }));
  const before = new Map(pals.map((g) => [g.home, JSON.stringify(g)])), looks = new Map(home.guests.map((g) => [g.home, g.minimi])), here = () => pals.filter((g) => !g.hidden);
  const palOf = (which) => (typeof which === 'string' && which !== 'me' ? here()[Number(which.slice(5))] : null);
  const snap = () => JSON.stringify([room, pals]);
  const past = [], ui = frame('내 방 꾸미기', save, () => { const moved = pals.filter((g) => before.get(g.home) !== JSON.stringify(g)).map(({ home, at, hidden }) => ({ home, at, hidden })); return { decor: room, ...(moved.length && { guests: moved }) }; }), { stage, panel, status } = ui;
  const locks = locker(moods, home, ui, buy, 'decor', () => room);
  const undo = node('button', '되돌리기'), clear = node('button', '모두 치우기');
  ui.closed = () => stageView.stop();
  view.setAttribute('tabindex', '0');
  view.setAttribute('role', 'application');
  view.setAttribute('aria-label', '내 방. 화살표 키로 고른 물건을 옮기고 Delete 키로 치워요');
  const tools = node('div', '', 'deco-tools'), label = node('b'), flip = node('button', '뒤집기'), remove = node('button', '치우기');
  tools.append(label, flip, remove, undo, clear);
  stage.append(view, tools);

  const remember = () => { past.push(snap()); if (past.length > 60) past.shift(); ui.dirty = true; };
  const change = (run) => { remember(); run(); draw(); };
  function draw() {
    const pal = palOf(picked), item = picked === 'me' || pal ? null : room.items[picked];
    void stageView.show({ room, me: home.minimi, pick: picked, dancing: Boolean(panel.querySelector('.deco-pals')), guests: here().map((g) => ({ at: g.at, me: { ...looks.get(g.home), dance: g.dance || looks.get(g.home).dance } })) });
    label.textContent = picked === 'me' ? '내 캐릭터' : pal ? `${pal.nick}님의 캐릭터` : item ? nameOf(item[0]) : '';
    flip.hidden = !item || Boolean(WALL[item[0]]);
    remove.hidden = !item;
    locks.tally();
    undo.disabled = !past.length;
    clear.disabled = !room.items.length;
    for (const mark of panel.querySelectorAll('[data-count]')) { const n = room.items.filter(([id]) => id === mark.dataset.count).length; mark.textContent = n || ''; mark.hidden = !n; }
    for (const row of panel.querySelectorAll('[data-pal]')) { const g = pals.find((x) => x.home === row.dataset.pal); row.querySelector('select').value = g.dance; row.querySelector('button').textContent = g.hidden ? '보이기' : '숨기기'; row.classList.toggle('away', g.hidden); }
    for (const button of panel.querySelectorAll('[data-key]')) button.setAttribute('aria-pressed', String(room[button.dataset.key] === Number(button.dataset.value)));
  }
  const spotOf = (which) => (which === 'me' ? ['me', ...room.me, 0] : palOf(which) ? ['me', ...decor.seats(room, here().map((g) => g.at))[Number(which.slice(5))], 0] : room.items[which]);
  const moveTo = (which, x, y) => {
    const [id, , , flipped] = spotOf(which), place = decor.locate(id, x, y, flipped);
    if (palOf(which)) palOf(which).at = place.slice(0, 2); else if (which === 'me') room.me = place.slice(0, 2); else room.items[which] = [id, ...place];
  };
  view.onpointerdown = (event) => {
    const p = stageView.point(event);
    picked = stageView.hit(p);
    if (picked !== null) {
      const [x, y] = decor.pointOf(...spotOf(picked));
      drag = { dx: x - p.x, dy: y - p.y, before: snap() };
      view.setPointerCapture(event.pointerId);
    }
    draw();
  };
  view.onpointermove = (event) => {
    const p = stageView.point(event);
    if (!drag) { if (event.pointerType === 'mouse') view.style.cursor = stageView.hit(p) === null ? '' : 'grab'; return; }
    moveTo(picked, p.x + drag.dx, p.y + drag.dy);
    draw();
  };
  view.onpointerup = view.onpointercancel = () => {
    if (drag && drag.before !== snap()) { past.push(drag.before); ui.dirty = true; }
    drag = null; draw();
  };
  const takeAway = () => { if (picked === null || typeof picked === 'string') return; const gone = picked; change(() => { room.items.splice(gone, 1); picked = null; }); };
  view.onkeydown = (event) => {
    const step = { ArrowLeft: [-4, 0], ArrowRight: [4, 0], ArrowUp: [0, -3], ArrowDown: [0, 3] }[event.key];
    if (picked === null) return;
    if (step) { event.preventDefault(); const [x, y] = decor.pointOf(...spotOf(picked)); change(() => moveTo(picked, x + step[0], y + step[1])); }
    if (event.key === 'Delete' || event.key === 'Backspace') { event.preventDefault(); takeAway(); }
  };
  remove.onclick = takeAway;
  flip.onclick = () => change(() => { const [id, a, b, f] = room.items[picked]; room.items[picked] = [id, ...decor.fit(id, a, b, f ? 0 : 1)]; });
  clear.onclick = () => change(() => { room.items = []; picked = null; });
  undo.onclick = () => { if (past.length) [room, pals] = JSON.parse(past.pop()); picked = null; draw(); };

  const add = (id) => {
    if (room.items.length >= decor.MAX_ITEMS) { status.textContent = '방이 가득 찼어요. 다른 물건을 치우고 놓아 주세요.'; return; }
    status.textContent = '';
    const turn = room.items.length * 17 % 60;
    change(() => { room.items.push([id, ...(WALL[id] ? decor.fit(id, 35 + turn, 48, 1) : decor.fit(id, 40 + turn, 95 - turn / 2, 0))]); picked = room.items.length - 1; });
  };
  const goods = (list) => {
    const grid = node('div', '', 'deco-goods');
    for (const [id, item] of locks.sort('room', list)) {
      const button = node('button', '', 'deco-item'), art = node('canvas'), count = node('i', '', 'deco-count');
      count.dataset.count = id;
      button.append(art, node('span', item.name), count);
      locks.wire(button, `room:${id}`, () => add(id));
      grid.append(button);
      void sprite(decor, id, WALL[id] ? 1 : 0).then(({ picture: p }) => { art.width = p.width * 2; art.height = p.height * 2; const pen = art.getContext('2d'); pen.imageSmoothingEnabled = false; pen.drawImage(p, 0, 0, art.width, art.height); });
    }
    return [grid];
  };
  const choices = (title, key, list, paint) => {
    const { box, row } = group(title);
    list.forEach((entry, i) => {
      const button = paint(entry, i);
      button.dataset.key = key; button.dataset.value = i;
      button.onclick = () => change(() => { room[key] = i; });
      row.append(button);
    });
    return box;
  };
  const crowd = () => [Object.assign(node('div', '', 'deco-pals'), { role: 'list' })].map((box) => {
    for (const { home: id, nick } of pals) {
      const row = node('div', '', 'deco-pal'), hide = node('button'), find = () => pals.find((g) => g.home === id);
      row.dataset.pal = id; row.role = 'listitem';
      hide.onclick = () => change(() => { find().hidden = !find().hidden; picked = null; });
      row.append(node('b', nick), hide); box.append(row);
    }
    return box;
  });
  ui.fill({
    floor: ['가구', () => goods(FLOOR)],
    hang: ['벽 장식', () => goods(WALL)],
    base: ['벽지·바닥', () => [choices('벽지', 'wall', decor.COLORS.wall, swatch), choices('바닥', 'floor', decor.COLORS.floor, swatch), choices('커튼', 'curtain', decor.COLORS.curtain, swatch), choices('창밖', 'view', decor.VIEWS, word)]],
    ...(pals.length && { pals: ['솔메이트', crowd] }),
  }, draw);
  if (tab && pals.length) panel.parentElement.querySelector(`[data-tab="${tab}"]`)?.click();
}

// 캐릭터 꾸미기: 부위마다 입혀 보고 고른다. 고르는 그림에는 지금 모습에 그것만 바꿔 입은 캐릭터가 나온다
export function minimi({ home, moods, save, buy }) {
  const { PARTS, COLORS, EMPTY } = moods.minimi;
  let me = { ...EMPTY, ...home.minimi };
  const past = [], ui = frame('캐릭터 꾸미기', save, () => ({ minimi: me })), { canvas: view, paint: show } = screen(BODY.w, BODY.h, 4, 'deco-me');
  const actor = performer(moods.minimi, () => { if (actor.frame) show((pen) => pen.drawImage(actor.frame, 0, 0)); });
  const locks = locker(moods, home, ui, buy, 'minimi', () => me);
  let dancing = false, round = 0, pulling = false;
  ui.closed = () => { round++; actor.stop(); };
  const undo = node('button', '되돌리기'), random = node('button', '아무거나 입기'), basic = node('button', '처음 모습'), tools = node('div', '', 'deco-tools'), worn = node('div', '', 'deco-worn');
  view.setAttribute('role', 'img'); view.setAttribute('aria-label', '내 캐릭터');
  tools.append(undo, random, basic); ui.stage.append(view, worn, tools);
  const change = (next) => { past.push(me); if (past.length > 60) past.shift(); me = { ...me, ...next }; ui.dirty = true; draw(); };
  const colorOf = (key) => `${key}Color`;
  function draw() {
    void actor.set(me, dancing); void drawLooks(); locks.tally();
    undo.disabled = !past.length;
    for (const b of ui.panel.querySelectorAll('[data-key]')) b.setAttribute('aria-pressed', String(String(me[b.dataset.key]) === b.dataset.value));
    for (const own of ui.panel.querySelectorAll('.deco-own')) own.sync();
    for (const box of ui.panel.querySelectorAll('.deco-keep input')) box.checked = me.keepFace;
    for (const bar of ui.panel.querySelectorAll('.deco-length')) { bar.hidden = !PARTS.hair.items[me.hair].grow; bar.lastChild.value = me.hairLength; }
    // 입은 것을 모아 보이고, 벗을 수 있는 것은 누르면 벗는다
    worn.replaceChildren(...Object.entries(PARTS).filter(([key, { items }]) => items.none && me[key] !== 'none').map(([key, { name, items }]) => {
      const b = node('button', `${items[me[key]].name} ✕`);
      b.setAttribute('aria-label', `${name} ${items[me[key]].name} 벗기`);
      b.onclick = () => change({ [key]: 'none' });
      return b;
    }));
  }
  // 고르는 그림은 하나씩 이어서 찍고, 그 사이 다른 것을 고르면 멈추고 새로 시작한다
  async function drawLooks() {
    const mine = ++round;
    for (const b of ui.panel.querySelectorAll('.deco-look')) {
      const made = await lookOf(moods, me, b.dataset.key, b.dataset.value);
      if (mine !== round) return;
      enlarge(b.firstChild, made, 3);
    }
  }
  undo.onclick = () => { if (past.length) me = past.pop(); draw(); };
  basic.onclick = () => change(EMPTY);
  random.onclick = () => {
    const any = (list) => list[Math.floor(Math.random() * list.length)], next = {};
    for (const [key, { items, colors }] of Object.entries(PARTS)) { next[key] = items.none && Math.random() < 0.5 ? 'none' : any(Object.keys(items).filter((id) => !locks.locked(`${key}:${id}`))); if (colors) next[colorOf(key)] = Math.floor(Math.random() * COLORS[colors].length); }
    next.hairLength = Math.floor(Math.random() * 21) * 5;
    change(next);
  };
  const colorsOf = (title, key, list) => {
    const { box, row } = group(title);
    list.forEach((entry, i) => { const b = swatch(entry); b.dataset.key = key; b.dataset.value = i; b.onclick = () => change({ [key]: i }); row.append(b); });
    // 팔레트에 없는 색은 색상표에서 고르거나 값을 적는다
    const own = node('div', '', 'deco-own'), pick = document.createElement('input'), code = document.createElement('input');
    const now = () => (typeof me[key] === 'string' ? me[key] : list[me[key]][0]);
    const use = (text) => {
      const [, hex] = text.trim().toLowerCase().match(/^#?([0-9a-f]{6}|[0-9a-f]{3})$/) ?? [];
      code.setAttribute('aria-invalid', String(!hex));
      if (hex) { ui.status.textContent = ''; const color = `#${hex.length === 3 ? [...hex].map((c) => c + c).join('') : hex}`; if (color !== now()) change({ [key]: color }); }
      return Boolean(hex);
    };
    pick.type = 'color'; pick.setAttribute('aria-label', `${title} 직접 고르기`);
    code.maxLength = 7; code.spellcheck = false; code.autocomplete = 'off'; code.setAttribute('aria-label', `${title} 값`);
    pick.onchange = () => use(pick.value);
    code.oninput = () => { if (/^#?[0-9a-f]{6}$/i.test(code.value.trim())) use(code.value); };
    code.onchange = () => { if (!use(code.value)) ui.status.textContent = '색 값은 #ff8800처럼 적어 주세요.'; };
    own.sync = () => { pick.value = now(); if (document.activeElement !== code || code.value.replace('#', '').length === 6) code.value = now(); code.setAttribute('aria-invalid', 'false'); own.classList.toggle('on', typeof me[key] === 'string'); };
    own.append(pick, code); row.append(own);
    return box;
  };
  const looks = (key) => {
    const { name, items } = PARTS[key], { box, row } = group(name, 'deco-goods');
    for (const [id, item] of locks.sort(key, items)) { const b = node('button', '', 'deco-item deco-look'); b.dataset.key = key; b.dataset.value = id; b.append(node('canvas'), node('span', item.name)); locks.wire(b, `${key}:${id}`, () => { ui.status.textContent = ''; change({ [key]: id, ...(key === 'hair' && id !== me.hair && { hairLength: 50 }) }); }); row.append(b); }
    return box;
  };
  // 춤이 표정을 바꾸지 않고 고른 눈과 입을 그대로 둔다
  const keep = () => { const wrap = node('label', '', 'song-switch deco-keep'), box = document.createElement('input'); box.type = 'checkbox'; box.onchange = () => change({ keepFace: box.checked }); wrap.append(box, '내 표정 그대로'); return wrap; };
  // 머리 길이. 끄는 동안 바로 보이고, 되돌리기는 끌기 한 번을 한 번으로 친다
  const length = () => {
    const wrap = node('label', '머리 길이', 'deco-length'), bar = document.createElement('input'); bar.type = 'range'; bar.min = 0; bar.max = 100; bar.step = 5;
    bar.oninput = () => { const next = { hairLength: Number(bar.value) }; if (pulling) { me = { ...me, ...next }; draw(); } else { pulling = true; change(next); } };
    bar.onchange = () => { pulling = false; };
    wrap.append(bar); return wrap;
  };
  const tab = (key) => [PARTS[key].name, () => [...(PARTS[key].colors ? [colorsOf(`${PARTS[key].name} 색`, colorOf(key), COLORS[PARTS[key].colors])] : []), ...(key === 'hair' ? [length()] : []), ...(key === 'dance' ? [keep()] : []), looks(key)]];
  ui.fill({
    hair: tab('hair'),
    look: ['얼굴', () => [colorsOf('피부색', 'skin', COLORS.skin), looks('eyes'), looks('mouth'), looks('face')]],
    ...Object.fromEntries(['hat', 'top', 'bottom', 'shoes', 'hand', 'back', 'dance'].map((key) => [key, tab(key)])),
  }, () => { dancing = Boolean(ui.panel.querySelector('[data-key="dance"]')); draw(); });
}

// 프로필 꾸미기: 왼쪽 틀의 그림과 글귀, 홈 제목
const SHOT = [400, 448]; // 올리는 사진의 크기
export function profile({ home, moods, save, sendPhoto, getSongs = () => [], tab = 'words', field: focusField = '' }) {
  // 사진: old 올려 둔 것, shot 새로 고른 것 { image, x, y }(x, y는 잘라 낼 자리 0~1), 없으면 그림
  let old = home.photo ? `/api/photo?home=${home.public_id}&v=${home.photo}` : null, shot = null;
  const paper = node('canvas', '', 'deco-shot'); [paper.width, paper.height] = SHOT;
  const cut = () => { // 비율을 지키며 틀을 가득 채운다
    const { image, x, y } = shot, [w, h] = SHOT, k = Math.max(w / image.width, h / image.height), pen = paper.getContext('2d');
    pen.fillStyle = '#fff'; pen.fillRect(0, 0, w, h); pen.imageSmoothingQuality = 'high';
    pen.drawImage(image, (w - image.width * k) * x, (h - image.height * k) * y, image.width * k, image.height * k);
  };
  // 캔버스에 새로 그려 보내므로 사진에 든 위치 정보는 남지 않는다
  const packed = async () => {
    for (const quality of [0.86, 0.75, 0.6, 0.45, 0.3]) { const blob = await new Promise((done) => paper.toBlob(done, 'image/jpeg', quality)); if (blob?.size <= 140000) return blob; }
    throw new Error('too big');
  };
  const saveAll = async (body) => { if (shot) await sendPhoto(await packed()); else if (home.photo && !old) await sendPhoto(null); await save(body); };
  const values = Object.fromEntries(['title', 'subtitle', 'intro', 'sign', 'cover', 'note', 'mood', 'accent'].map((key) => [key, home[key]]));
  const music = { card: home.music?.card ?? '', memory: home.music?.memory ?? '' };
  const ui = frame('프로필 편집', saveAll, () => ({ profile: values, ...(moods.musicHomes && { music }) }));
  const frameBox = node('div', '', 'deco-cover'), note = node('p'), draw = () => {
    const cover = moods.homeCovers[values.cover];
    const image = node('img'); if (old) { image.src = old; image.alt = '내 프로필 사진'; }
    if (shot) cut();
    frameBox.replaceChildren(shot ? paper : old ? image : picture('0 0 200 224', cover.art), note);
    frameBox.classList.toggle('photo', Boolean(shot || old));
    note.textContent = values.note || (shot || old ? '' : cover.note.join('\n')); note.style.color = shot || old ? '' : cover.ink;
    for (const b of ui.panel.querySelectorAll('.deco-covers button')) b.setAttribute('aria-pressed', String(!shot && !old && Number(b.dataset.value) === values.cover));
  };
  ui.stage.append(frameBox);
  // 새로 고른 사진은 끌어서 보일 자리를 맞춘다
  let grab = null;
  paper.onpointerdown = (event) => { grab = { x: event.clientX, y: event.clientY, from: { ...shot } }; paper.setPointerCapture(event.pointerId); };
  paper.onpointermove = (event) => {
    if (!grab || !shot) return;
    const { image } = shot, [w, h] = SHOT, k = Math.max(w / image.width, h / image.height), view = w / paper.clientWidth, limit = (v) => Math.max(0, Math.min(1, v));
    const roomX = w - image.width * k, roomY = h - image.height * k;
    if (roomX < -1) shot.x = limit(grab.from.x + (event.clientX - grab.x) * view / roomX);
    if (roomY < -1) shot.y = limit(grab.from.y + (event.clientY - grab.y) * view / roomY);
    cut();
  };
  paper.onpointerup = paper.onpointercancel = () => { grab = null; };
  ui.panel.addEventListener('input', () => draw());
  ui.fill({
    look: ['그림', () => {
      const { box, row } = group('프로필 그림', 'deco-covers');
      moods.homeCovers.forEach((cover, i) => { const b = node('button'); b.dataset.value = i; b.append(picture('0 0 200 224', cover.art)); b.setAttribute('aria-label', cover.alt); b.onclick = () => { values.cover = i; shot = old = null; ui.dirty = true; draw(); }; row.append(b); });
      const photo = group('프로필 사진'), pick = node('button', '사진 올리기', 'deco-word'), file = document.createElement('input');
      file.type = 'file'; file.accept = 'image/*'; file.hidden = true; pick.onclick = () => file.click();
      file.onchange = async () => {
        const [chosen] = file.files; file.value = '';
        if (!chosen) return;
        ui.status.textContent = '';
        try { shot = { image: await createImageBitmap(chosen, { imageOrientation: 'from-image' }), x: 0.5, y: 0.5 }; ui.dirty = true; draw(); }
        catch { ui.status.textContent = '이 사진은 열 수 없어요. JPG나 PNG 사진으로 골라 주세요.'; }
      };
      photo.row.append(pick, file);
      const accent = node('label', '포인트 색상'), color = document.createElement('input');
      color.type = 'color'; color.value = values.accent; color.oninput = () => { values.accent = color.value; ui.dirty = true; };
      accent.append(color);
      return [photo.box, box, field(ui, values, '그림 위 글귀', 'note', 24, 'textarea'), field(ui, values, 'TODAY IS..', 'mood', 10), accent];
    }],
    words: ['글', () => [field(ui, values, '홈 제목', 'title', 30), field(ui, values, '서브타이틀', 'subtitle', 60), field(ui, values, '자기소개', 'intro', 100, 'textarea'), field(ui, values, '인사말', 'sign', 60, 'textarea')]],
    ...(moods.musicHomes ? { music: ['대표곡', () => {
      const picker = songChoice({ songs: getSongs(), value: music.card, label: '내 홈의 대표곡', empty: '대표곡 없음', onChange: (card) => { music.card = card; if (!card) music.memory = ''; ui.dirty = true; ui.refresh(); } });
      const memory = field(ui, music, '이 노래에 얽힌 추억 한마디', 'memory', 100, 'textarea');
      memory.querySelector('textarea').placeholder = '중3 수학여행 버스에서 계속 듣던 노래';
      memory.querySelector('textarea').disabled = !music.card;
      return [picker, memory];
    }] } : {}),
  }, draw, tab || 'words');
  if (focusField === 'intro' || focusField === 'sign') ui.panel.querySelector(`[name="${focusField}"]`)?.focus();
}
