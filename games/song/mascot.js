// 마스코트 방울이: 솔방울 그 자체. 신나면 비늘이 하나씩 빠진다. 직접 그린 그림이다.
// 미니미와 같은 굵기·색으로 그리고, 동작도 moves.js와 같은 방식(박자별 자세)으로 적는다. 바닥 가운데가 (88, 160)이다
// 자세 값은 moves.js와 같다. note는 곁에 띄우는 그림('good' 'zzz' 'star' 'sweat'), drop은 빠진 비늘이 있는 곳(1 튀어나옴, 2 떨어짐, 3 바닥)이다
import { REST, flip, sampleOf } from './moves.js';

const INK = '#3b3030', WIDE = 3.4, CONE = '#b98a70', LIP = '#d9ac8a', CREAM = '#fff0dc', MOUTH = '#d9584f';
const F = (d, c, w = WIDE) => `<path d="${d}" fill="${c}" stroke="${INK}" stroke-width="${w}"/>`;
const P = (d, c) => `<path d="${d}" fill="${c}"/>`;
const I = (d, w = 3, c = INK) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}"/>`;
const T = (how, art) => `<g transform="${how}">${art}</g>`;
const O = (x, y, a, b = a) => `M${x - a} ${y}a${a} ${b} 0 1 0 ${a * 2} 0a${a} ${b} 0 1 0 ${-a * 2} 0z`;
const mirror = (art) => art + T('matrix(-1 0 0 1 176 0)', art);

// 비늘은 아래 줄부터 겹쳐 올린다. 왼쪽 위의 한 장이 빠지는 자리다
const BODY = 'M88 34c34 0 54 36 54 70 0 33-22 49-54 49s-54-16-54-49c0-34 20-70 54-70z';
const scale = (x, y, c = CONE) => `<path d="M${x} ${y}v10q2 13 12 15 10-2 12-15v-10z" fill="${c}" stroke="${INK}" stroke-width="2.4"/>`;
const cone = (bare) => {
  let scales = '';
  for (let row = 7; row >= 0; row--) for (let x = 4 + (row % 2 ? 12 : 0), y = 26 + row * 17; x < 160; x += 24) scales += bare && row === 2 && x === 52 ? scale(x, y, '#8d6552') : scale(x, y) + I(`M${x + 7} ${y + 17}q5 3 10 0`, 3, LIP);
  return `<clipPath id="cone"><path d="${BODY}"/></clipPath>${P(BODY, CONE)}<g clip-path="url(#cone)">${scales}</g><path d="${BODY}" fill="none" stroke="${INK}" stroke-width="${WIDE}"/>`;
};
const whole = cone(false), bare = cone(true), sprig = F('M88 36c-3-14-16-19-25-14 3 11 14 16 25 14zM88 36c0-16 13-24 25-20 1 12-11 20-25 20z', '#8cc58a');
const hand = F('M0-7c12 2 14 16 6 29-3 4-9 4-12 0C-14 10-12-5 0-7z', CONE);
const flake = scale(-12, -12) + I('M-5 5q5 3 10 0', 3, LIP);
const DROP = { 1: 'translate(28 34) rotate(-30)', 2: 'translate(8 88) rotate(-100)', 3: 'translate(14 150) rotate(-160)' };
const star = (x, y) => P(`M${x} ${y - 9}l3 6 6 3-6 3-3 6-3-6-6-3 6-3z`, '#ffc93c');
const NOTE = {
  good: T('rotate(8 154 48)', P(O(154, 48, 5, 4), '#5a9aa4') + I('M158 48v-17l9 4', 3, '#5a9aa4')),
  zzz: I('M136 40h10l-10 11h10', 3, '#6f8fb8') + I('M152 20h12l-12 13h12', 3, '#6f8fb8'),
  star: star(18, 74) + star(156, 40) + star(148, 74),
  sweat: F('M144 52q9 11 0 14-9-3 0-14z', '#9fd4f5', 2.4),
};
const EYES = { open: P(O(67, 111, 4.6, 5.4) + O(109, 111, 4.6, 5.4), INK), shut: I('M61 112q6 5 12 0M103 112q6 5 12 0'), joy: I('M61 113q6-8 12 0M103 113q6-8 12 0') };
const MOUTHS = {
  shut: I('M82 118q3 4 6 0 3 4 6 0', 2.8),
  open: P('M81 117h14q0 11-7 11t-7-11z', MOUTH) + I('M81 117h14q0 11-7 11t-7-11z', 2.4),
  oh: F(O(88, 121, 3.2, 4), MOUTH, 2.4),
};

function draw(pose = {}) {
  const p = { ...REST, ...pose }, f = (v) => +v.toFixed(1);
  const face = T(`translate(${f(p.look[0] * 1.6)} ${f(p.look[1] * 1.6)})`, EYES[p.eyes ?? 'open'] + P(O(57, 121, 6.4, 4) + O(119, 121, 6.4, 4), '#ff9d92') + MOUTHS[p.mouth ?? 'shut']);
  const squash = p.sq ? ` translate(88 160) scale(${+(1 + p.sq * 0.6).toFixed(3)} ${+(1 - p.sq).toFixed(3)}) translate(-88 -160)` : '';
  return `<g stroke-linecap="round" stroke-linejoin="round">${p.note ? NOTE[p.note] : ''}<g transform="translate(${f(p.x)} ${f(p.y)})${squash}">${mirror(F(O(104, 155, 10, 6.5), CONE))}`
    + `<g transform="translate(${f(p.bx)} ${f(p.by)}) rotate(${f(p.lean + p.tilt * 0.6)} 88 150)">`
    + T(`rotate(${f(p.sway ?? 0)} 88 36)`, sprig) + (p.drop ? bare : whole) + F(O(88, 114, 43, 28), CREAM) + face
    + T(`translate(35 116) rotate(${f(p.l)})`, hand) + T(`translate(141 116) rotate(${f(-p.r)})`, hand) + `</g></g>${p.drop ? T(DROP[p.drop], flake) : ''}</g>`;
}

const hop = { every: 1, add: true, keys: [[0, { by: 3.2, sq: 0.04 }, 'out'], [0.5, {}]] };
const sway = { bx: -3.2, lean: -6, tilt: -4, look: [-1, 0], l: 96, r: 40, note: 'good' };
const glad = { l: 110, r: 110, eyes: 'joy', mouth: 'open' }, oops = { mouth: 'oh', look: [-2, 1], tilt: -5, note: 'sweat', drop: 3 };
const MOVES = {
  // 가만히 있다가 혼자 들썩이고, 비늘이 빠지자 모른 척한다
  rest: { bpm: 143, beats: 32, per: 1, tracks: [
    { every: 2, keys: [[0, {}], [1, { by: 1.6 }]] },
    [[0, {}, 'hold'], [7, { eyes: 'shut' }, 'hold'], [8, {}, 'hold'], [10, { look: [-1, 0] }, 'hold'], [12, { look: [1, 0], tilt: 5 }, 'hold'], [15, { eyes: 'shut' }, 'hold'], [16, {}, 'hold'],
      [18, { ...glad, tilt: -7 }, 'hold'], [19, { ...glad, tilt: 7 }, 'hold'], [20, { ...glad, tilt: -7 }, 'hold'], [21, { ...glad, tilt: 7, drop: 1 }, 'hold'], [22, { mouth: 'oh', drop: 2 }, 'hold'], [23, oops, 'hold'], [26, { look: [2, -1], tilt: 6, drop: 3 }, 'hold'], [29, { eyes: 'shut' }, 'hold'], [30, {}, 'hold']],
  ] },
  // 누르면 신나서 뛰다가 비늘을 흘린다
  shed: { bpm: 120, beats: 8, tracks: [[
    [0, { ...glad, tilt: -8 }], [1, { ...glad, tilt: 8, y: -6.4 }], [2, { ...glad, tilt: -8 }], [3, { ...glad, tilt: 8, y: -6.4, l: 130, r: 130, drop: 1 }], [3.5, { ...glad, drop: 2 }],
    [4, { ...oops }], [5.5, { ...oops }], [6, { look: [2, -1], tilt: 6, drop: 3 }], [7.5, { look: [2, -1], tilt: 6, drop: 3 }],
  ], hop] },
  dance: { bpm: 112, beats: 4, tracks: [[[0, sway], [1, { ...flip(sway), mouth: 'open' }], [2, sway], [3, { ...flip(sway), eyes: 'joy', mouth: 'open' }]], hop] },
  // 뽑는 동안 두근두근
  wait: { bpm: 160, beats: 2, tracks: [{ every: 0.5, keys: [[0, { l: 60, r: 60, bx: -1.6 }], [0.25, { l: 84, r: 84, bx: 1.6 }]] }, [[0, { mouth: 'oh', look: [0, -1] }, 'hold'], [1, { mouth: 'oh', look: [0, -1] }, 'hold']], hop] },
  // 너무 좋아서 비늘까지 흘리며 뛴다
  cheer: { bpm: 132, beats: 4, tracks: [
    { every: 2, keys: [[0, { by: 4.8, sq: 0.1, l: 30, r: 30, eyes: 'joy', mouth: 'open', note: 'star' }, 'in'], [1, { y: -14.4, sq: -0.05, l: 136, r: 136, eyes: 'joy', mouth: 'open', note: 'star' }, 'out']] },
    [[0, { drop: null }, 'hold'], [1, { drop: 1 }, 'hold'], [1.5, { drop: 2 }, 'hold'], [2, { drop: 3 }, 'hold'], [3.5, { drop: null }, 'hold']],
  ] },
  // 뽑기권이 없으면 존다
  sleep: { bpm: 50, beats: 4, per: 2, tracks: [[[0, { eyes: 'shut', tilt: 6, by: 1.6, l: 12, r: 12 }], [1, { eyes: 'shut', tilt: 8, by: 3.2, l: 12, r: 12, note: 'zzz' }], [2, { eyes: 'shut', tilt: 6, by: 1.6, l: 12, r: 12, note: 'zzz' }], [3, { eyes: 'shut', tilt: 8, by: 3.2, l: 12, r: 12 }]]] },
};
const made = new Map();
function play(_, id) {
  const move = MOVES[id];
  if (!made.has(id)) made.set(id, sampleOf(move).map(draw));
  return { step: 60000 / move.bpm / (move.per ?? 4), frames: made.get(id) };
}
// 도트로 찍을 범위와 칸 수(한 칸 1.6)
export const MASCOT = { name: '방울이', body: { box: [-8, -16, 192, 179.2], w: 120, h: 112 }, MOVES, draw, play };
