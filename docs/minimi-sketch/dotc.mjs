import { pathToFileURL } from 'node:url'; import { writeFileSync } from 'node:fs';
const { DECOR } = await import(pathToFileURL(process.argv[2] + '/games/song/decor.js'));
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), mix = (a, b, t) => '#' + rgb(a).map((v, i) => Math.round(v + (rgb(b)[i] - v) * t).toString(16).padStart(2, '0')).join('');
let uid = 0;
// 화풍마다 면과 팔다리를 칠하는 방법이 다르다
function pen(st) {
  const defs = [], ids = {}, grad = (c) => ids[c] ??= (() => { const id = `g${uid++}`; defs.push(`<radialGradient id="${id}" cx=".36" cy=".24" r=".85"><stop offset="0" stop-color="${mix(c, '#ffffff', 0.42)}"/><stop offset=".45" stop-color="${c}"/><stop offset="1" stop-color="${mix(c, '#6a4a7a', 0.26)}"/></radialGradient>`); return `url(#${id})`; })();
  const line = (c) => st.line === 'own' ? mix(c, '#5a3a34', 0.55) : st.line;
  return { defs,
    face: (d, c, extra = '') => st.toy ? `<path d="${d}" fill="${grad(c)}" ${extra}/>` : `<path d="${d}" fill="${c}" ${st.line ? `stroke="${line(c)}" stroke-width="${st.w}"` : ''} ${extra}/>`,
    limb: (d, w, c) => (st.line ? `<path d="${d}" fill="none" stroke="${line(c)}" stroke-width="${w + st.w}"/><path d="${d}" fill="none" stroke="${c}" stroke-width="${w - st.w}"/>` : `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}"/>${st.toy ? `<path d="${d}" fill="none" stroke="${mix(c, '#ffffff', 0.4)}" stroke-width="${w * 0.28}" transform="translate(-3 -1)" opacity=".75"/>` : ''}`),
    plain: (d, c, o = 1) => `<path d="${d}" fill="${c}" opacity="${o}"/>`,
    ink: (d, c, w) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}"/>` };
}
const round = (x, y, rx, ry = rx) => `M${x - rx} ${y}a${rx} ${ry} 0 1 0 ${rx * 2} 0a${rx} ${ry} 0 1 0 ${-rx * 2} 0z`;
const HEAD = 'M59 60C59 34 77 24 100 24s41 10 41 36c3 25-15 39-41 39S56 85 59 60z';
const TORSO = 'M80 95c-8 5-13 22-12 44q32 8 64 0c1-22-4-39-12-44q-20 7-40 0z';
const LONG = 'M69 101c-9 16-13 42-13 62q44 10 88 0c0-20-4-46-13-62q-31 8-62 0z';
// 머리가 전체 높이의 절반을 조금 넘는 비율(도트 시안과 같다)
const HEADUP = '<g transform="translate(100 99) scale(1.12) translate(-100 -99)">', DOWN = 26;
function character(st, look, pose = {}) {
  const p = pen(st), P = st.pal, skin = P.skin, out = [], add = (...s) => out.push(...s), hair = P[look.hairC], top = P[look.top], low = P[look.low], shoe = P[look.shoe];
  const arm = (f, art) => `<g transform="rotate(${(f < 0 ? pose.l : pose.r) ?? 0} ${f < 0 ? 77 : 123} 106)">${art}</g>`, X = (x, f) => 100 + f * x;
  const suit = look.kind === 'bunny';
  if (look.hair === 'long') add(HEADUP + p.face('M58 48c-12 30-11 54-6 74q48 12 96 0c5-20 6-44-6-74z', hair) + '</g>');
  if (suit) add(p.face(round(131, 138, 9), '#ffffff'));
  // 다리와 신발
  for (const f of [-1, 1]) add(p.limb(`M${X(st.gap ?? 12, f)} 134L${X(st.gap ?? 12.5, f)} 170`, st.gap ? 17.5 : 19, look.skirt ? skin : low));
  for (const f of [-1, 1]) add(`<g transform="translate(${X(0, f)} -26) scale(${f} 1)">${p.face('M3 205c-1-11 4-15 11-15 9 0 16 7 16 13 0 4-3 5-7 5H7c-3 0-4-1-4-3z', shoe)}</g>`);
  if (look.skirt) add(p.face('M74 124L126 124C130 134 135 142 138 149Q100 160 62 149C65 142 70 134 74 124z', low));
  // 팔은 몸통 뒤쪽에서 시작한다
  for (const f of [-1, 1]) { const whole = `M${X(23, f)} 106Q${X(37, f)} 118 ${X(38, f)} 132`, half = `M${X(23, f)} 106Q${X(30, f)} 112 ${X(34, f)} 121`; add(arm(f, p.limb(whole, 15, skin) + p.limb(look.sleeve === 'short' ? half : `M${X(23, f)} 106Q${X(36, f)} 116 ${X(37.5, f)} 127`, look.sleeve === 'wide' ? 21 : 18, top) + (suit ? p.face(round(X(38, f), 133, 9.5), top) : ''))); }
  add(p.face(look.coat ? LONG : TORSO, top));
  if (look.kind === 'tee') add(p.plain('M70 116q30 6 60 0l1.500 10q-31 6-63 0z', '#ffffff', 0.85));
  if (look.kind === 'school') add(p.plain('M88 97l12 18 12-18q-12 4-24 0z', '#ffffff'), p.plain('M100 106l-7-5v10zM100 106l7-5v10z', P.red), p.plain(round(100, 126, 1.8) + round(100, 137, 1.8), '#ffffff'));
  if (look.kind === 'hood') add(p.face('M82 95q18 20 36 0l4 6q-22 24-44 0z', mix(top, '#5a3a60', 0.14)), p.plain('M84 120q16 5 32 0l5 14q-21 5-42 0z', mix(top, '#5a3a60', 0.13)));
  if (suit) add(p.plain(round(100, 122, 18, 17), '#fff7f4'));
  // 머리
  add(HEADUP);
  if (suit) { for (const f of [-1, 1]) add(`<g transform="rotate(${f * 9} 100 60)">${p.face(`M${X(12, f)} 24C${X(8, f)} -8 ${X(14, f)} -26 ${X(21, f)} -26S${X(34, f)} -6 ${X(30, f)} 26z`, top)}${p.plain(`M${X(17, f)} 18C${X(15, f)} -4 ${X(18, f)} -17 ${X(21, f)} -17S${X(27, f)} -4 ${X(25, f)} 18z`, P.pink2)}</g>`); add(p.face('M50 62C48 28 73 13 100 13s52 15 50 49c1 29-20 44-50 44S49 91 50 62z', top), p.face('M65 64c0-22 15-31 35-31s35 9 35 31c1 20-13 31-35 31S64 84 65 64z', skin), p.plain('M84 34q8 12 16 3 8 9 16-3-16-5-32 0z', hair)); }
  else {
    for (const f of [-1, 1]) add(p.face(round(X(41, f), 68, 6.5, 7), skin));
    add(p.face(HEAD, skin));
  }
  // 얼굴
  if (!st.filter) add(st.face(p, P, look));
  if (look.hair === 'bowl') add(p.face('M57 66C48 30 71 13 100 13s52 17 43 53c-3-3-5-9-6-16-13 2-26-1-34-10-8 9-23 13-39 11-2 6-4 12-7 15z', hair));
  if (look.hair === 'long') add(p.face('M57 80C46 32 71 13 100 13s54 19 43 67c-4-6-7-17-8-29-16-2-29-9-35-20-6 11-19 18-35 20-1 12-4 23-8 29z', hair));
  if (look.hair === 'puff') { const c = [[64, 44, 15], [74, 28, 16], [92, 19, 16], [111, 20, 16], [127, 30, 16], [137, 45, 14], [82, 38, 14], [102, 35, 14], [120, 40, 12]]; if (st.line) add(...c.map(([x, y, r]) => p.face(round(x, y, r), hair)), ...c.map(([x, y, r]) => p.plain(round(x, y, r - st.w / 2), hair))); else add(...c.map(([x, y, r]) => p.face(round(x, y, r), hair))); }
  if (st.shine && !suit) add(p.ink(look.hair === 'puff' ? 'M80 23q8-7 17-7' : 'M74 33q9-10 23-11', mix(hair, '#ffffff', 0.45), 4));
  if (look.phones) { add(p.ink('M57 62C52 0 148 0 143 62', st.line ? (st.line === 'own' ? '#6b4a44' : st.line) : P.navy, st.line ? 6 + st.w : 7)); if (st.line) add(p.ink('M57 62C52 0 148 0 143 62', P.yellow, 6 - st.w)); for (const f of [-1, 1]) add(p.face(`M${X(37, f)} 56q0-4 ${f * 5}-4h${f * 3}q${f * 8} 0 ${f * 8} 9v10q0 9 ${f * -8} 9h${f * -3}q${f * -5} 0 ${f * -5}-4z`, P.yellow)); }
  if (look.clip) add(p.plain(round(127, 45, 5), P.yellow), p.plain(round(127, 45, 2), '#ffffff'));
  add('</g>');
  return `<defs>${p.defs.join('')}</defs><ellipse cx="100" cy="208" rx="38" ry="6" fill="#4b3a5a" opacity=".13"/><g class="body" ${st.filter ? `filter="url(#${st.filter})"` : ''} stroke-linecap="round" stroke-linejoin="round"><g transform="translate(0 ${DOWN})">${out.join('')}</g></g>${st.filter ? `<g class="body" stroke-linecap="round"><g transform="translate(0 ${DOWN})">${HEADUP}${st.face(p, P, look)}</g></g></g>` : ''}`;
}
const blush = (c, o, rx = 7, ry = 4.5, y = 80, x = 27) => `<ellipse cx="${100 - x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${c}" opacity="${o}"/><ellipse cx="${100 + x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${c}" opacity="${o}"/>`;
const eyes = (x, y, rx, ry, c, shine = 0) => [-1, 1].map((f) => `<g class="eye"><ellipse cx="${100 + f * x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${c}"/>${shine ? `<circle cx="${100 + f * x - rx * 0.3}" cy="${y - ry * 0.38}" r="${shine}" fill="#fff"/>` : ''}</g>`).join('');
const STYLES = [
  { key: 'A', name: '말랑 그림', desc: '선 없이 부드러운 색 덩어리로만 그렸습니다. 가장 편안하고 군더더기가 없습니다.',
    pal: { skin: '#ffdcc2', brown: '#7a5145', black: '#4a3f52', orange: '#e59a63', mint: '#8ccabb', navy: '#5b6d9c', red: '#ec7d75', pink: '#ffb9c6', pink2: '#ff94aa', yellow: '#ffd27a', white: '#fffaf2', denim: '#7ea3cf', grey: '#b9b6c9', cocoa: '#8f6a58' }, bg: '#dff0ea',
    face: () => eyes(16, 70, 3.1, 4, '#4a353a') + blush('#ff9a8e', 0.45) + '<path d="M95.500 77q4.500 4.500 9 0" fill="none" stroke="#a8584f" stroke-width="2.400"/>' },
  { key: 'B', name: '그림책', desc: '가는 색연필 선과 수채화 물감. 말씀하신 맑은 만화영화 분위기에 가장 가깝습니다.', line: 'own', w: 1.7, filter: 'paint',
    pal: { skin: '#fde3cb', brown: '#94694f', black: '#5e5058', orange: '#d79a5f', mint: '#a9c9a0', navy: '#7189ad', red: '#d98274', pink: '#f3c3c0', pink2: '#e9a09c', yellow: '#efd08a', white: '#fbf5e6', denim: '#93afc6', grey: '#c5c1b8', cocoa: '#a07f68' }, bg: '#f4ecd9',
    face: () => eyes(16, 70, 2.5, 3.6, '#54403c') + blush('#ec9a86', 0.4, 8, 5) + '<path d="M96 78q4 3 8 0" fill="none" stroke="#9c5f52" stroke-width="1.700"/><path d="M80 60q4-2.500 7-1M113 59q4-1.500 7 1" fill="none" stroke="#7d5a4c" stroke-width="1.500"/>' },
  { key: 'C', name: '메신저 이모티콘', desc: '굵고 고른 선, 적은 색, 최소한의 얼굴. 표정과 몸짓이 크게 보이고 아주 작아도 또렷합니다.', line: '#3b3030', w: 4,
    pal: { skin: '#fff6ec', brown: '#a9745a', black: '#5a4c58', orange: '#ffb168', mint: '#9fe0cf', navy: '#7f9be0', red: '#ff7f78', pink: '#ffc4d2', pink2: '#ff9ab2', yellow: '#ffdc6b', white: '#ffffff', denim: '#9cc4f2', grey: '#d5d2de', cocoa: '#b98a70' }, bg: '#fff0c9',
    face: () => eyes(18, 70, 3.4, 3.8, '#3b3030') + blush('#ff9d92', 0.9, 5.5, 3.6, 79, 29) + '<path d="M94 75q3 4 6 0 3 4 6 0" fill="none" stroke="#3b3030" stroke-width="2.800"/>' },
  { key: 'D', name: '장난감 피규어', desc: '말랑한 플라스틱 인형처럼 빛과 그늘이 있습니다. 뽑기 캡슐에서 꺼낸 느낌이라 모으고 싶어집니다.', toy: 1, shine: 1,
    pal: { skin: '#ffd6b8', brown: '#80503f', black: '#4d4460', orange: '#f29a55', mint: '#6fcfbb', navy: '#5672c4', red: '#f26d6a', pink: '#ffacc2', pink2: '#ff86a6', yellow: '#ffc94f', white: '#fdf8f4', denim: '#6c9fe0', grey: '#b3b3d0', cocoa: '#9a6a52' }, bg: '#dfe3fa',
    face: () => eyes(16.5, 69, 4.3, 5.6, '#3a2a35', 1.7) + blush('#ff8d86', 0.5, 7.5, 5, 81) + '<path d="M95.500 78q4.500 5 9 0" fill="none" stroke="#a5504a" stroke-width="2.600"/>' },
];
const LOOKS = [
  { kind: 'tee', hair: 'bowl', hairC: 'brown', top: 'mint', sleeve: 'short', low: 'denim', shoe: 'white' },
  { kind: 'school', hair: 'long', hairC: 'black', top: 'navy', low: 'grey', skirt: 1, shoe: 'cocoa', clip: 1 },
  { kind: 'hood', hair: 'puff', hairC: 'orange', top: 'red', sleeve: 'wide', low: 'cocoa', shoe: 'white', phones: 1 },
  { kind: 'bunny', hairC: 'brown', top: 'pink', sleeve: 'wide', low: 'pink', shoe: 'pink' },
];
// 방과 가구를 화풍에 맞춘다: 같은 가구 그림의 색, 선, 면만 다시 칠한다
const sat = (c, by) => { const v = rgb(c), g = v[0] * 0.3 + v[1] * 0.59 + v[2] * 0.11; return '#' + v.map((n) => Math.max(0, Math.min(255, Math.round(g + (n - g) * by))).toString(16).padStart(2, '0')).join(''); };
const TONE = {
  A: (c) => mix(sat(c, 1.12), '#ffeee2', 0.24), B: (c) => mix(sat(c, 0.88), '#f6e7c8', 0.2), C: (c) => mix(sat(c, 1.35), '#ffffff', 0.26), D: (c) => mix(sat(c, 1.28), '#f3e6ff', 0.1),
};
function restyle(svg, key, ink = null) {
  const defs = [], ids = {}, tone = (c) => (/^#[\da-f]{8}$/i.test(c) ? TONE[key](c.slice(0, 7)) + c.slice(7) : /^#[\da-f]{3}$/i.test(c) ? TONE[key]('#' + [...c.slice(1)].map((x) => x + x).join('')) : /^#[\da-f]{6}$/i.test(c) ? TONE[key](c) : c);
  const glow = (c) => ids[c] ??= (() => { const id = `r${uid++}`; defs.push(`<linearGradient id="${id}" x1="0" y1="0" x2=".7" y2="1"><stop offset="0" stop-color="${mix(c, '#ffffff', 0.38)}"/><stop offset=".5" stop-color="${c}"/><stop offset="1" stop-color="${mix(c, '#7a5a9a', 0.17)}"/></linearGradient>`); return `url(#${id})`; })();
  const out = svg.replace(/<(path|circle|ellipse|rect|g)\b([^>]*?)(\/?)>/g, (all, tag, attrs, end) => {
    const get = (n) => attrs.match(new RegExp(`\\b${n}="([^"]*)"`))?.[1], fill = get('fill'), stroke = get('stroke'), solid = fill && fill !== 'none';
    if (!fill && !stroke) return all;
    let rest = attrs.replace(/\b(fill|stroke)="[^"]*"/g, ''); const c = solid ? tone(fill) : fill;
    const width = (w) => { rest = rest.replace(/\bstroke-width="[^"]*"/, ''); return ` stroke-width="${w}" stroke-linejoin="round"`; };
    let line = stroke && stroke !== 'none' ? tone(stroke) : stroke, extra = '';
    if (solid && line && line !== 'none' && c.length === 7) { // 테두리가 있는 면
      if (key === 'A' || key === 'D') { line = c; extra = width(1.7); }
      if (key === 'B') { line = mix(c, '#6b4a3c', 0.55); extra = width(0.6); }
      if (key === 'C') { line = ink ? mix(c, ink, 0.6) : '#3b3030'; extra = width(1.15); }
    } else if (key === 'C' && !solid && line && line !== 'none') line = mix(line, '#3b3030', 0.35);
    const paint = key === 'D' && solid && c.length === 7 && tag !== 'g' ? glow(c) : c;
    return `<${tag}${rest.trimEnd()}${fill ? ` fill="${paint}"` : ''}${line ? ` stroke="${key === 'D' && line === c ? paint : line}"` : ''}${extra}${end}>`;
  });
  return `<defs>${defs.join('')}</defs>${out}`;
}
const ROOM = { A: { wall: 1, floor: 4, curtain: 2, view: 0 }, B: { wall: 3, floor: 1, curtain: 1, view: 0 }, C: { wall: 7, floor: 5, curtain: 6, view: 0 }, D: { wall: 5, floor: 8, curtain: 2, view: 1 } };
const items = [['bed', 24, 66, 0], ['ruground', 84, 84, 0], ['bookcase', 62, 7, 0], ['plant', 66, 7, 0], ['drawers', 100, 10, 0], ['turntable', 100, 10, 0], ['lamp', 12, 24, 0], ['teddy', 24, 112, 0], ['table', 104, 62, 0], ['cake', 98, 62, 0], ['cat', 72, 118, 0], ['bandposter', 100, 52, 1], ['photo', 22, 52, 1], ['clock', 108, 62, 0], ['lights', 66, 70, 1]].map((i) => [i[0], ...DECOR.fit(...i)]);
// 도트였던 고양이를 같은 곡선 그림으로 바꾼다
DECOR.FLOOR.cat.art = '<ellipse cy="1" rx="12" ry="4" fill="#5b4630" opacity=".16"/><path d="M7-2C15-2 16-9 13-13" fill="none" stroke="#d9c3a0" stroke-width="3.200" stroke-linecap="round"/><path d="M-8 1C-10-9-4-12 0-12S10-9 8 1Q0 3-8 1z" fill="#fff3df" stroke="#cdbb9c"/><path d="M-9-14l0-8 5 3.500q4-1 8 0l5-3.500 0 8C10-7 5-5 0-5S-10-7-9-14z" fill="#fff3df" stroke="#cdbb9c"/><circle cx="-3.800" cy="-12.500" r="1" fill="#4a353a"/><circle cx="3.800" cy="-12.500" r="1" fill="#4a353a"/><ellipse cx="-6" cy="-10" rx="1.500" ry="1" fill="#ff9a8e"/><ellipse cx="6" cy="-10" rx="1.500" ry="1" fill="#ff9a8e"/><path d="M-1.500-10.500q.75 1 1.500 0 .75 1 1.500 0" fill="none" stroke="#a8584f" stroke-width=".7"/>';
function scene(st) {
  const place = (l, n, x, y) => `<g class="d${n}" transform="translate(${x} ${y}) scale(.31) translate(-100 -206)">${character(st, l)}</g>`;
  const [before, after] = DECOR.draw({ ...DECOR.EMPTY, ...ROOM[st.key], me: [92, 92], items }, '@@').split('@@').map((s) => s);
  const mark = '<g id="here"/>', [a, z] = restyle(before + mark + after, st.key).split(mark), me = place(LOOKS[2], 2, 10, -3) + place(LOOKS[1], 1, -16, 2);
  return st.filter ? (() => { const cut = a.lastIndexOf('<g'); return `<g filter="url(#paper)">${a.slice(0, cut)}</g>${a.slice(cut)}${me}</g><g filter="url(#paper)">${z.replace('</g>', '')}</g>`; })() : a + me + z;
}

const C = STYLES[2], kinds = [
  { key: 'C1', name: '살짝 도트', desc: '도트가 촘촘합니다. C의 느낌이 거의 그대로이고, 가까이 보면 계단 모양 결이 보입니다.', u: 1.6, st: { ...C, w: 3.4 }, zoom: 1 },
  { key: 'C2', name: '또렷한 도트', desc: '검은 선 한 줄과 납작한 색. 도트 하나하나가 눈에 보여 옛날 미니룸 느낌이 또렷합니다.', u: 3.2, st: { ...C, w: 3.6, gap: 13.6, face: () => '' }, zoom: 2, face: 1 },
  { key: 'C3', name: '그 시절 미니미', desc: 'C2에서 검은 선을 옷과 머리 색에 맞춘 진한 색 선으로 바꿨습니다. 가장 부드럽고 싸이월드에 가깝습니다.', u: 3.2, st: { ...C, w: 3.6, gap: 13.6, line: 'own', face: () => '' }, zoom: 2, face: 1, ink: '#5a3238' },
];
C.pal.skin = '#ffeedd';
const POSE = [[{ r: -66 }, { r: -90 }], [{}, { dy: 1 }], [{ r: -12, l: 10 }, { r: -84, dy: 1 }], [{ l: 14, r: -14, dy: 1 }, { l: 80, r: -80, dy: -3 }]];
const W = 48, HH = 82; // C2 기준 도트 수. 발바닥은 아래에서 4칸 위
const data = kinds.map((k) => {
  const rm = { ...DECOR.EMPTY, wall: 4, floor: 1, curtain: 2, view: 0, me: [92, 92], items };
  const svg = restyle(DECOR.draw(rm, '<g id="here"/>').replaceAll('stroke-width=".6"', 'stroke-width="1"'), 'C', k.ink), cut = svg.indexOf('<g id="here"/>'), open = svg.lastIndexOf('<g data-i="me"', cut), close = svg.indexOf('</g>', cut) + 4;
  const defs = svg.slice(0, svg.indexOf('</defs>') + 7);
  return { ...k, st: undefined, line: k.ink ? '#5a3238' : '#3b3030', chars: LOOKS.map((l, i) => POSE[i].map((p) => ({ dy: p.dy ?? 0, svg: character(k.st, l, p).replace(/<ellipse cx="100" cy="208"[^>]*>/, '') }))), room: [svg.slice(0, open), defs + svg.slice(close)] };
});
const json = JSON.stringify(data).replaceAll('<', '\\u003c');
writeFileSync(process.argv[3], `<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>C 도트 시안</title><style>
*{box-sizing:border-box}body{margin:0;background:#dfe9ee;color:#35303a;font:16px/1.65 "Noto Sans KR",sans-serif;word-break:keep-all}canvas{display:block;image-rendering:pixelated}main{max-width:1160px;margin:auto;padding:32px 18px 70px}h1{margin:0 0 4px;font-size:29px}p{margin:2px 0 14px;max-width:70ch}section{margin-top:18px;padding:18px 20px;border-radius:10px;background:#fff}h2{display:flex;align-items:center;gap:10px;margin:0;font-size:22px}h2 b{padding:0 10px;border-radius:7px;background:#2f7683;color:#fff}
.row{display:grid;grid-template-columns:minmax(0,1fr) 590px;gap:18px;align-items:start}.people{display:grid;grid-template-columns:1fr 1fr;gap:10px}.people div{display:grid;place-items:end center;padding:8px 0 6px;border:1px solid #c9dbe3;border-radius:6px;background:linear-gradient(#eef7fb,#fff)}.people canvas{width:144px;height:246px}
.mini{position:relative;border:1px solid #9db9c6;border-radius:6px;background:#fff;padding:0 10px 10px}.mini h3{margin:0;padding:8px 2px 6px;color:#2f7683;font:700 16px/1.4 Gulim,"굴림",Dotum,sans-serif}.mini .box{position:relative;border:1px solid #cfdde3;background:linear-gradient(#fbfdfd,#eaf2f4)}.mini canvas{width:100%;height:auto}.say{position:absolute;left:33%;top:33%;padding:5px 10px;border:1px solid #6b7d88;border-radius:4px;background:#fff;color:#35303a;font:14px/1.4 Gulim,"굴림",Dotum,sans-serif}.say::after{content:"";position:absolute;left:28px;bottom:-6px;width:9px;height:9px;border:solid #6b7d88;border-width:0 1px 1px 0;background:#fff;transform:rotate(45deg)}
@media(max-width:1000px){.row{grid-template-columns:minmax(0,1fr)}.people{grid-template-columns:repeat(4,1fr);gap:6px}.people canvas{width:72px;height:123px}section{padding:14px 12px}.say{font-size:13px;top:28%}}
</style><main><h1>C에 싸이월드 도트를 더하면</h1><p>C의 단순한 얼굴과 비율은 그대로 두고 결만 도트로 바꿨습니다. 방도 캐릭터와 같은 크기의 도트입니다.</p><div id="list"></div></main>
<script type="module">
const DATA = ${json}, W = ${W}, H = ${HH};
const lum = (r, g, b) => r * 0.3 + g * 0.59 + b * 0.11;
// 크게 그린 그림을 칸마다 가장 많은 색 하나로 바꾼다. 번진 색이 생기지 않아 깨끗하다
async function dots(svg, box, w, h, n = 8) {
  const img = new Image(); img.src = URL.createObjectURL(new Blob(['<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + box + '" width="' + w * n + '" height="' + h * n + '">' + svg + '</svg>'], { type: 'image/svg+xml' })); await img.decode();
  const big = document.createElement('canvas'); big.width = w * n; big.height = h * n; const g = big.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0); URL.revokeObjectURL(img.src);
  const d = g.getImageData(0, 0, w * n, h * n).data, out = document.createElement('canvas'); out.width = w; out.height = h; const o = out.getContext('2d'), px = o.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const m = new Map(); let solid = 0;
    for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) { const i = ((y * n + b) * w * n + x * n + a) * 4; if (d[i + 3] < 128) continue; solid++; const k = d[i] << 16 | d[i + 1] << 8 | d[i + 2]; m.set(k, (m.get(k) ?? 0) + (lum(d[i], d[i + 1], d[i + 2]) < 95 ? (n === 8 && w < 90 ? 1.15 : 1.35) : 1)); }
    if (solid < n * n * 0.5) continue; let best = 0, top = -1; for (const [k, v] of m) if (v > top) { top = v; best = k; } const i = (y * w + x) * 4; px.data[i] = best >> 16; px.data[i + 1] = best >> 8 & 255; px.data[i + 2] = best & 255; px.data[i + 3] = 255; }
  o.putImageData(px, 0, 0); return out;
}
// 작은 도트의 얼굴은 한 칸씩 직접 찍는다
const FACE = { mouth: ['K.KK.K', '.K..K.'] };
function face(c, line) { const x = c.getContext('2d'), mid = W / 2, dot = (a, b, w, h, k) => { x.fillStyle = k; x.fillRect(mid + a, b, w, h); }; for (const a of [-7, 5]) dot(a, 41, 2, 3, line); for (const a of [-11, 8]) dot(a, 45, 3, 2, '#ffab9f'); FACE.mouth.forEach((r, b) => [...r].forEach((k, a) => k === 'K' && dot(a - 3, 44 + b, 1, 1, line))); }
const live = [], still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const make = (tag, cls = '', text = '') => { const n = document.createElement(tag); n.className = cls; n.textContent = text; return n; };
for (const k of DATA) {
  const f = k.u === 1.6 ? 2 : 1, w = W * f, h = H * f, box = [100 - W * 3.2 / 2, 212 - H * 3.2 + 6.4, W * 3.2, H * 3.2].join(' ');
  const s = make('section'), t = make('h2'), row = make('div', 'row'), people = make('div', 'people'), mini = make('div', 'mini'), frame = make('div', 'box'); t.append(make('b', '', k.key), k.name);
  s.append(t, make('p', '', k.desc), row); row.append(people, mini); document.querySelector('#list').append(s);
  const sprites = await Promise.all(k.chars.map((poses) => Promise.all(poses.map(async (p) => { const c = await dots(p.svg, box, w, h); if (k.face) face(c, k.line); return { c, dy: p.dy * f }; }))));
  const paint = (g, i, n, x, y) => { const p = sprites[i][n]; g.fillStyle = '#4b3a5a26'; for (let a = -2 * f; a <= 2 * f; a++) { const r = Math.round(12 * f * Math.sqrt(1 - (a / (2.5 * f)) ** 2)); g.fillRect(x + w / 2 - r, y + h - 4 * f + a, r * 2, 1); } g.drawImage(p.c, x, y + p.dy); };
  sprites.forEach((_, i) => { const d = make('div'), c = document.createElement('canvas'); c.width = w; c.height = h; c.setAttribute('role', 'img'); c.setAttribute('aria-label', k.name + ' 차림 ' + (i + 1)); d.append(c); people.append(d); live.push((n) => { const g = c.getContext('2d'); g.clearRect(0, 0, w, h); paint(g, i, n, 0, 0); }); });
  const RW = 288 * f, RH = 212 * f, [back, over] = await Promise.all(k.room.map((r) => dots(r, '6 -6 288 212', RW, RH, f === 2 ? 5 : 8))), c = document.createElement('canvas'); c.width = RW; c.height = RH; c.setAttribute('role', 'img'); c.setAttribute('aria-label', k.name + ' 방');
  frame.append(c, make('div', 'say', '♬ 노래 들으러 와~')); mini.append(make('h3', '', 'Mini Room'), frame);
  live.push((n) => { const g = c.getContext('2d'); g.clearRect(0, 0, RW, RH); g.drawImage(back, 0, 0); paint(g, 2, n, 137 * f, 94 * f); paint(g, 1, n, 106 * f, 100 * f); g.drawImage(over, 0, 0); });
}
let last = -1; (function tick(t) { const n = still ? 0 : Math.floor(t / 420) % 2; if (n !== last) { last = n; for (const run of live) run(n); } requestAnimationFrame(tick); })(0);
</script></html>`);
