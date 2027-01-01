// 그림(SVG)을 도트로 찍는다. 칸마다 가장 많은 색 하나만 남겨, 번진 색이 생기지 않는다
const FINE = 5; // 한 칸을 가로세로 몇 번 살펴볼지
const cache = new Map();
const dark = (r, g, b) => r * 0.3 + g * 0.59 + b * 0.11 < 95;

export function reduce(data, w, h, n = FINE) {
  const out = new Uint8ClampedArray(w * h * 4), row = w * n, seen = new Map();
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let solid = 0, soft = 0, at = 0; seen.clear();
    for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) {
      const i = ((y * n + b) * row + x * n + a) * 4;
      if (data[i + 3] < 128) { if (data[i + 3] > 20) { soft++; at = i; } continue; }
      solid++;
      const key = data[i] << 16 | data[i + 1] << 8 | data[i + 2];
      seen.set(key, (seen.get(key) ?? 0) + (dark(data[i], data[i + 1], data[i + 2]) ? 1.35 : 1)); // 선이 끊기지 않게 어두운 색을 조금 더 친다
    }
    if (solid < n * n / 2) { if (soft > n * n / 2) out.set(data.subarray(at, at + 4), (y * w + x) * 4); continue; } // 그림자와 빛은 비치는 채로 둔다
    let best = 0, top = -1;
    for (const [key, count] of seen) if (count > top) { top = count; best = key; }
    out.set([best >> 16, best >> 8 & 255, best & 255, 255], (y * w + x) * 4);
  }
  return out;
}

async function make(svg, box, w, h) {
  const url = URL.createObjectURL(new Blob([`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box.join(' ')}" width="${w * FINE}" height="${h * FINE}">${svg}</svg>`], { type: 'image/svg+xml' }));
  try {
    const image = new Image(); image.src = url; await image.decode();
    const big = document.createElement('canvas'); big.width = w * FINE; big.height = h * FINE;
    const pen = big.getContext('2d', { willReadFrequently: true }); pen.drawImage(image, 0, 0);
    const small = document.createElement('canvas'); small.width = w; small.height = h;
    small.getContext('2d').putImageData(new ImageData(reduce(pen.getImageData(0, 0, big.width, big.height).data, w, h), w, h), 0, 0);
    return small;
  } finally { URL.revokeObjectURL(url); }
}

// 같은 그림은 한 번만 찍는다. 오래된 것부터 버린다
export function dots(svg, box, w, h) {
  const key = `${w}x${h}|${box}|${svg}`;
  if (!cache.has(key)) {
    const job = make(svg, box, w, h); job.catch(() => cache.delete(key));
    cache.set(key, job);
    if (cache.size > 600) cache.delete(cache.keys().next().value);
  }
  return cache.get(key);
}

const el = (tag, cls = '') => { const n = document.createElement(tag); n.className = cls; return n; };
// 도트를 정수배로 키워 두면, 화면에서 어떤 크기로 줄어들어도 칸이 고르게 보인다
export function screen(w, h, zoom, cls = '') {
  const canvas = el('canvas', cls), pen = canvas.getContext('2d'); canvas.width = w * zoom; canvas.height = h * zoom;
  return { canvas, paint(run) { pen.setTransform(1, 0, 0, 1, 0, 0); pen.clearRect(0, 0, canvas.width, canvas.height); pen.imageSmoothingEnabled = false; pen.setTransform(zoom, 0, 0, zoom, 0, 0); run(pen); } };
}

// 캐릭터: 한 칸은 1.6. 발바닥 가운데 (100, 180)이 도트로는 (69, 168)이다. 좌우는 묶은 머리가 춤출 때 휘날려도 잘리지 않을 만큼 둔다. 위쪽은 높은 모자를 쓰고 뛰어도 잘리지 않을 만큼 둔다
export const DOT = 1.6, BODY = { box: [-10.4, -88.8, 220.8, 275.2], w: 138, h: 172, foot: [69, 168] };
// 방에서 춤출 때는 1.3배로 크게 찍는다. 도트 크기는 방과 같다
const BIG = { box: [-10.7, -89.37, 221.4, 275.52], w: 180, h: 224, foot: [90, 219] };
const calm = matchMedia?.('(prefers-reduced-motion: reduce)');
// 쉬는 모습이나 춤(minimi.play)을 도트로 찍어 돌려 보인다. 새 그림이 준비될 때까지는 앞 그림을 보인다
export function performer(minimi, onFrame, body = BODY) {
  let frames = [], step = 420, at = 0, from = 0, timer = 0, serial = 0, key = '', shown = body, since = 0;
  // 시계를 보고 장면을 고르므로 늦게 불려도 박자가 밀리지 않는다. 빠른 춤은 화면이 바뀔 때마다, 느린 동작은 바뀔 때만 깨어난다
  const halt = () => { clearTimeout(timer); cancelAnimationFrame(timer); };
  const tick = () => {
    const now = performance.now(), next = Math.floor((now - from) / step) % frames.length;
    if (next !== at) { at = next; onFrame(); }
    if (frames.length > 1) timer = step < 40 ? requestAnimationFrame(tick) : setTimeout(tick, step - (now - from) % step + 1);
  };
  const start = (made, ms, size) => { halt(); if (size !== shown) since = performance.now(); frames = made; step = ms; shown = size; at = -1; tick(); };
  return {
    get frame() { return frames[Math.max(0, at) % frames.length]; },
    get size() { return shown; },
    get since() { return since; }, // 크기가 바뀐 때
    // tempo를 주면 그 빠르기에 맞춰, 같은 시계로 여럿이 한 박자로 춘다. fps를 낮추면 장면을 덜 찍는다
    async set(me, dancing = false, { size = body, tempo = 0, fps = 60 } = {}) {
      const next = JSON.stringify([me, dancing, size.w, tempo, fps]); if (next === key) return; key = next;
      const mine = ++serial, act = minimi.play(me, dancing && !calm?.matches ? me.dance : 'rest');
      let all = calm?.matches ? act.frames.slice(0, 1) : act.frames, pace = act.step;
      if (tempo) { // 두 배나 절반 빠르기의 춤은 그 배수로 맞춘다
        pace *= act.bpm / (tempo * 2 ** Math.round(Math.log2(act.bpm / tempo)));
        let gap = 1; for (let g = 2; pace * g <= 1000 / fps; g++) if (all.length % g === 0) gap = g;
        all = all.filter((_, i) => i % gap === 0); pace *= gap;
      }
      const make = (list) => Promise.all(list.map((svg) => dots(svg, size.box, size.w, size.h)));
      // 장면이 많은 춤은 띄엄띄엄 먼저 찍어 바로 보이고, 두 배씩 촘촘하게 채워 간다
      const gaps = all.length > 60 ? [8, 4, 2, 1].filter((gap) => all.length % gap === 0) : [1];
      for (const gap of gaps) {
        const list = all.filter((_, i) => i % gap === 0), made = [], lump = gap === gaps[0] ? list.length : 8;
        for (let i = 0; i < list.length; i += lump) { made.push(...await make(list.slice(i, i + lump))); if (mine !== serial) return; }
        if (gap === gaps[0]) from = tempo ? 0 : performance.now();
        start(made, pace * gap, size);
      }
    },
    stop() { serial++; key = ''; halt(); },
  };
}

// 마스코트 한 마리. act(동작)으로 하던 동작을 바꾸고, act(동작, ms)는 그동안만 하고 돌아온다
export function mascotView(mascot, cls = 'mascot') {
  const { canvas, paint } = screen(mascot.body.w, mascot.body.h, 2, cls);
  const actor = performer(mascot, () => { if (actor.frame) paint((pen) => pen.drawImage(actor.frame, 0, 0)); }, mascot.body);
  let usual = 'rest', timer = 0;
  const go = (act) => void actor.set({ dance: act }, true);
  return {
    canvas,
    act(name, ms = 0) {
      if (!ms) { usual = name; if (!timer) go(name); return; }
      clearTimeout(timer); go(name);
      timer = setTimeout(() => { timer = 0; go(usual); }, ms);
    },
    stop() { clearTimeout(timer); timer = 0; actor.stop(); },
  };
}

// 방: 물건마다 한 번만 찍어 두고 겹쳐 그린다. 한 칸은 0.5
const VIEW = [6, -6, 288, 212], FINE_ROOM = 2;
let ruler;
function boundsOf(svg) {
  if (!ruler) { ruler = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); ruler.setAttribute('style', 'position:absolute;width:0;height:0;visibility:hidden'); ruler.setAttribute('aria-hidden', 'true'); }
  (document.querySelector('dialog[open]') ?? document.body).append(ruler); ruler.innerHTML = svg;
  const b = ruler.firstElementChild.getBBox(), x = Math.floor(b.x - 2), y = Math.floor(b.y - 2);
  ruler.replaceChildren(); ruler.remove();
  return [x, y, Math.ceil(b.x + b.width + 2) - x, Math.ceil(b.y + b.height + 2) - y];
}
const sprites = new Map();
export function sprite(decor, id, side = 0) {
  const key = `${id}${side}`;
  if (!sprites.has(key)) { const svg = decor.art(id, side), box = boundsOf(svg), job = dots(svg, box, box[2] * FINE_ROOM, box[3] * FINE_ROOM).then((picture) => ({ picture, box })); job.catch(() => sprites.delete(key)); sprites.set(key, job); }
  return sprites.get(key);
}
const outlined = new Map();
function outline(picture) {
  if (outlined.has(picture)) return outlined.get(picture);
  const n = el('canvas'); n.width = picture.width + 4; n.height = picture.height + 4;
  const pen = n.getContext('2d'); for (const [x, y] of [[0, 2], [4, 2], [2, 0], [2, 4], [1, 1], [3, 1], [1, 3], [3, 3]]) pen.drawImage(picture, x, y);
  pen.globalCompositeOperation = 'source-in'; pen.fillStyle = '#1c78d0'; pen.fillRect(0, 0, n.width, n.height);
  if (outlined.size > 40) outlined.clear();
  outlined.set(picture, n); return n;
}
// 떠오르는 음표
const NOTES = ['#ff8fab', '#ffd166', '#7fd1c7', '#a9a1f0'].map((c, i) => `<g fill="${c}" stroke="#3b3030" stroke-width="1.6" stroke-linejoin="round">${i % 2 ? '<path d="M5 3 15 1v11h-2.500V5.500L7.500 6.500V15H5z"/><ellipse cx="4.800" cy="15" rx="3.200" ry="2.500"/><ellipse cx="12.300" cy="12.500" rx="3.200" ry="2.500"/>' : '<path d="M7 2h2.500q1 3.500 5 5.500l-1 3.500Q10.500 9 9.500 8v7H7z"/><ellipse cx="6.500" cy="15" rx="3.500" ry="2.700"/>'}</g>`);
const noteArt = () => Promise.all(NOTES.map((svg) => dots(svg, [0, -1, 18, 20], 18, 20)));
export function roomView({ decor, minimi, cls = 'room-dots' }) {
  const { canvas, paint } = screen(VIEW[2] * FINE_ROOM, VIEW[3] * FINE_ROOM, 2, cls);
  let back = null, list = [], picked = null, serial = 0, due = 0, tempo = 0, notes = [], cast = { me: null, guests: [] };
  // 이름표는 화면 글자라서 방이 작아져도 읽힌다. 캐릭터 발밑을 따라 붙는다
  const tags = el('div', 'room-tags'); let names = new Map();
  function label() {
    const w = canvas.offsetWidth, h = canvas.offsetHeight, by = Math.min(w / VIEW[2], h / VIEW[3]); if (!by) return;
    tags.replaceChildren(...list.filter((o) => names.get(o.i)).map((o) => { const n = el('span', o.i === 'me' ? 'room-tag host' : 'room-tag'); n.dataset.actor = o.i; n.textContent = names.get(o.i); n.style.left = `${canvas.offsetLeft + (w - VIEW[2] * by) / 2 + (o.x - VIEW[0]) * by}px`; n.style.top = `${canvas.offsetTop + (h - VIEW[3] * by) / 2 + (o.y - VIEW[1] + 3) * by}px`; return n; }));
  }
  if (globalThis.ResizeObserver) new ResizeObserver(label).observe(canvas);
  const ask = () => { due ||= requestAnimationFrame(() => { due = 0; draw(); }); }; // 여럿이 움직여도 한 화면에 한 번만 그린다
  const person = performer(minimi, ask), friends = [];
  const actor = (i) => (i === 'me' ? person : friends[Number(i.slice(5))]);
  const spot = (o) => {
    const x = Math.round((o.x - VIEW[0]) * FINE_ROOM), y = Math.round((o.y - VIEW[1]) * FINE_ROOM);
    if (o.id === 'me') { const { frame, size } = actor(o.i); return frame && [frame, x - size.foot[0], y - size.foot[1]]; }
    return [o.picture, x + o.box[0] * FINE_ROOM, y + o.box[1] * FINE_ROOM];
  };
  // 춤추는 동안 스피커는 둥둥 울리고 불빛은 박자마다 밝아진다
  function thing(pen, [picture, x, y], id, beat) {
    const kind = tempo && (decor.FLOOR[id] ?? decor.WALL[id])?.beat, hit = Math.max(0, 1 - beat % 1 * 2.2), { width: w, height: h } = picture;
    const up = kind === 'sound' || kind === 'hop' ? Math.round(hit * 4) : 0, wide = kind === 'sound' ? Math.round(hit) : 0;
    pen.drawImage(picture, x - wide, y - up, w + wide * 2, h + up);
    if (kind !== 'glow' && kind !== 'blink') return;
    pen.save(); pen.globalCompositeOperation = 'lighter'; pen.globalAlpha = kind === 'glow' ? hit * 0.32 : 0.45;
    if (kind === 'blink') { pen.beginPath(); for (let i = Math.floor(beat) % 2; i < 6; i += 2) pen.rect(x + w * i / 6, y, w / 6, h); pen.clip(); }
    pen.drawImage(picture, x, y); pen.restore();
  }
  function draw() {
    if (!back) return;
    const now = performance.now(), beat = now * tempo / 60000;
    paint((pen) => {
      pen.drawImage(back, 0, 0);
      let singer = 0;
      // 음표는 소리 나는 물건 바로 앞에 그려, 그 앞에 선 캐릭터의 얼굴을 가리지 않는다
      const sing = (x, y) => {
        const n = singer++; if (!notes.length) return;
        for (let i = 0; i < 2; i++) {
          const t = beat / 5 + i / 2 + n * 0.37, life = t % 1, turn = Math.floor(t) + i + n;
          pen.globalAlpha = Math.min(1, life * 8, (1 - life) * 4);
          pen.drawImage(notes[turn % notes.length], Math.round(x - 9 + (turn % 2 ? 14 : -14) + Math.sin(life * 7 + n) * 6), Math.round(y - 8 - life * 52));
        }
        pen.globalAlpha = 1;
      };
      const loud = list.some((o) => decor.FLOOR[o.id]?.beat === 'sound');
      for (const o of list) {
        const at = spot(o); if (!at) continue;
        if (o.id !== 'me') { if (o.i === picked) pen.drawImage(outline(at[0]), at[1] - 2, at[2] - 2); thing(pen, at, o.id, beat); if (tempo && decor.FLOOR[o.id]?.beat === 'sound') sing(at[1] + at[0].width / 2, at[2]); continue; }
        const { size, since } = actor(o.i), x = at[1] + size.foot[0], y = at[2] + size.foot[1], k = size === BIG ? Math.min(1, 0.77 + (now - since) / 800) : 1;
        if (tempo && !loud && o.i === 'me') sing(x + 58, y - 90); // 소리 나는 물건이 없으면 주인 곁에서 떠오른다
        pen.fillStyle = '#4b3a5a30'; const wide = size === BIG ? 31 : 24, deep = size === BIG ? 5 : 4;
        for (let a = -deep; a <= deep; a++) { const r = Math.round(wide * Math.sqrt(1 - (a / (deep + 1)) ** 2)); pen.fillRect(x - r, y + a, r * 2, 1); }
        if (o.i === picked) pen.drawImage(outline(at[0]), at[1] - 2, at[2] - 2);
        if (k < 1) pen.drawImage(at[0], Math.round(x - size.foot[0] * k), Math.round(y - size.foot[1] * k), Math.round(size.w * k), Math.round(size.h * k)); else pen.drawImage(...at);
      }
    });
    if (tempo) ask();
  }
  // 주인을 먼저 찍고 친구를 한 명씩 찍는다. 친구는 장면을 덜 찍어 여럿이어도 가볍다
  async function act(dancing) {
    const { me, guests } = cast, mine = cast, live = dancing && !calm?.matches;
    tempo = live ? minimi.tempo(me.dance) : 0;
    const with_ = live ? { size: BIG, tempo } : {};
    if (live && !notes.length) noteArt().then((made) => { notes = made; }, () => {});
    ask(); await person.set(me, dancing, with_);
    for (let i = 0; i < guests.length; i++) { if (cast !== mine || (tempo > 0) !== live) return; await friends[i].set(guests[i].me, dancing, live ? { ...with_, fps: guests.length > 6 ? 10 : 20 } : {}); }
  }
  return {
    canvas, tags,
    // room은 꾸민 방, back은 통째로 그린 방(관리자 홈)과 캐릭터 자리. guests는 놀러 온 캐릭터들 [{ me, at, nick }]. nick이 있으면 발밑에 이름표를 단다
    async show({ room, me, whole, dancing = false, pick = null, guests = [], nick = '' }) {
      const mine = ++serial, order = whole ? [{ i: 'me', id: 'me', x: whole.x, y: whole.y }] : decor.layers(room, guests.map((g) => g.at ?? null));
      while (friends.length < guests.length) friends.push(performer(minimi, ask));
      for (const gone of friends.splice(guests.length)) gone.stop();
      list = list.filter((o) => o.id !== 'me' || o.i === 'me' || friends[Number(o.i.slice(5))]);
      cast = { me, guests }; void act(dancing).catch((error) => console.warn('캐릭터를 그리지 못했어요', error));
      const [base, ready] = await Promise.all([dots(whole ? whole.svg : decor.base(room), VIEW, VIEW[2] * FINE_ROOM, VIEW[3] * FINE_ROOM), Promise.all(order.map(async (o) => (o.id === 'me' ? o : { ...o, ...await sprite(decor, o.id, o.side) })))]);
      if (mine !== serial) return;
      back = base; list = ready; picked = pick; draw();
      names = new Map([['me', nick], ...guests.map((g, i) => [`guest${i}`, g.nick])]); label();
    },
    dance(dancing) { return act(dancing); },
    // 화면에서 누른 자리를 방 좌표로, 그 자리의 맨 앞 물건을 저장 순서로 돌려준다
    point(event) { const r = canvas.getBoundingClientRect(), by = Math.min(r.width / VIEW[2], r.height / VIEW[3]); return { x: VIEW[0] + (event.clientX - r.x - (r.width - VIEW[2] * by) / 2) / by, y: VIEW[1] + (event.clientY - r.y - (r.height - VIEW[3] * by) / 2) / by }; },
    hit({ x, y }) {
      for (const o of list.toReversed()) {
        const at = spot(o); if (!at) continue;
        const a = Math.round((x - VIEW[0]) * FINE_ROOM - at[1]), b = Math.round((y - VIEW[1]) * FINE_ROOM - at[2]);
        if (a < -3 || b < -3 || a > at[0].width + 3 || b > at[0].height + 3) continue;
        const near = at[0].getContext('2d').getImageData(a - 3, b - 3, 7, 7).data; // 손끝이 조금 벗어나도 집힌다
        for (let i = 3; i < near.length; i += 4) if (near[i] > 128) return o.i;
      }
      return null;
    },
    stop() { serial++; tempo = 0; cancelAnimationFrame(due); due = 0; person.stop(); for (const friend of friends) friend.stop(); },
  };
}
