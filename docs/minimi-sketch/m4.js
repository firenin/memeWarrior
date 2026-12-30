// 도트 미니미 시안 3(깔끔한 도트, 자연스러운 색). 관절이 있는 몸을 자세마다 도트로 다시 찍어, 옷을 갈아입어도 같은 춤을 춘다
export const W = 92, H = 88, OX = 46, OY = 80;
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), hex = (a) => '#' + a.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
const mix = (a, b, t) => { const [p, q] = [rgb(a), rgb(b)]; return hex(p.map((v, i) => v + (q[i] - v) * t)); };
// 색을 한 톤 가라앉히고 햇빛 색을 조금 섞는다
const calm = {}, tone = (c) => calm[c] ??= (() => { const p = rgb(c), g = p[0] * 0.3 + p[1] * 0.59 + p[2] * 0.11; return mix(hex(p.map((v) => g + (v - g) * 0.93)), '#fff0cf', 0.09); })();
// 밝은 면, 그늘 한 단계, 갈색 선. 그늘은 하늘빛이 도는 차가운 색이다
const memo = {}, ramp = (c) => memo[c] ??= (() => { const t = tone(c); return { hi: mix(t, '#fff4d6', 0.3), base: t, lo: mix(t, '#6f6aa0', 0.22), line: mix(t, '#51302a', 0.66) }; })();
// 모서리를 둥글려 덩어리를 매끈하게 한다
const soft = (pts, n = 2) => { for (; n; n--) pts = pts.flatMap(([x, y], i) => { const [p, q] = pts[(i + 1) % pts.length]; return [[x * 0.75 + p * 0.25, y * 0.75 + q * 0.25], [x * 0.25 + p * 0.75, y * 0.25 + q * 0.75]]; }); return pts; };
const poly = (pts) => { const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]); return { bb: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], f: (x, y) => { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [a, b] = pts[i], [p, q] = pts[j]; if ((b > y) !== (q > y) && x < (p - a) * (y - b) / (q - b) + a) c = !c; } return c; } }; };
const oval = (x, y, a, b) => ({ bb: [x - a, y - b, x + a, y + b], f: (u, v) => ((u - x) / a) ** 2 + ((v - y) / b) ** 2 <= 1 });
const cap = (x0, y0, x1, y1, r0, r1 = r0) => { const dx = x1 - x0, dy = y1 - y0, l = dx * dx + dy * dy || 1, m = Math.max(r0, r1); return { bb: [Math.min(x0, x1) - m, Math.min(y0, y1) - m, Math.max(x0, x1) + m, Math.max(y0, y1) + m], f: (x, y) => { const t = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / l)), r = r0 + (r1 - r0) * t; return (x - x0 - t * dx) ** 2 + (y - y0 - t * dy) ** 2 <= r * r; } }; };
const join = (...s) => ({ bb: [0, 1, 2, 3].map((i) => Math[i < 2 ? 'min' : 'max'](...s.map((q) => q.bb[i]))), f: (x, y) => s.some((q) => q.f(x, y)) });

function sheet() {
  const px = new Array(W * H).fill(null); let last = new Uint8Array(W * H);
  const each = (s, run) => { for (let y = Math.max(0, Math.floor(s.bb[1]) + OY); y <= Math.min(H - 1, Math.ceil(s.bb[3]) + OY); y++) for (let x = Math.max(0, Math.floor(s.bb[0]) + OX); x <= Math.min(W - 1, Math.ceil(s.bb[2]) + OX); x++) if (s.f(x - OX + 0.5, y - OY + 0.5)) run(y * W + x, x, y); };
  return {
    px,
    // 새 도형: 테두리, 왼쪽 위의 빛, 오른쪽 아래의 그늘
    fill(s, color, { flat = false, line = true } = {}) {
      const m = new Uint8Array(W * H), r = ramp(color); each(s, (i) => { m[i] = 1; });
      last = new Uint8Array(W * H);
      each(s, (i) => { const rim = !m[i - 1] || !m[i + 1] || !m[i - W] || !m[i + W]; if (rim && line) { px[i] = r.line; return; } last[i] = 1; px[i] = flat ? r.base : !m[i + 2] || !m[i + 2 * W] || !m[i + W + 2] ? r.lo : r.base; });
    },
    // 바로 앞 도형 안쪽에만 무늬를 넣는다
    on(s, color, shade = true) { const r = ramp(color); each(s, (i, x) => { if (last[i]) px[i] = shade && !last[i + 1] ? r.lo : r.base; }); },
    dot(x, y, w, h, color) { color = tone(color); for (let b = 0; b < h; b++) for (let a = 0; a < w; a++) { const X = Math.round(x) + a + OX, Y = Math.round(y) + b + OY; if (X >= 0 && X < W && Y >= 0 && Y < H) px[Y * W + X] = color; } },
    art(x, y, rows, colors, flip = false) { rows.forEach((row, b) => [...row].forEach((k, a) => { if (colors[k]) this.dot(x + (flip ? row.length - 1 - a : a), y + b, 1, 1, colors[k]); })); },
    tint(run) { for (let i = 0; i < px.length; i++) if (last[i]) { const c = run(i % W - OX, Math.floor(i / W) - OY, px[i]); if (c) px[i] = c; } },
    // 바깥 윤곽을 한 번 더 진하게
    edge() { const old = px.slice(); for (let i = W; i < px.length - W; i++) if (old[i] && (!old[i - 1] || !old[i + 1] || !old[i - W] || !old[i + W])) px[i] = mix(old[i], '#3d2822', 0.38); },
  };
}

export const BODY = {
  cozy: { name: '2.5등신', head: [15, 13, -37.5], sh: [-25, 6], hip: [-11.5, 6], arm: 10.5, aw: 2.9, lw: 3.2 },
  short: { name: '2등신', head: [15, 13.5, -33], sh: [-20, 6.5], hip: [-9, 6], arm: 9.5, aw: 2.7, lw: 3 },
  mid: { name: '2.5등신', head: [14.5, 13, -39], sh: [-26, 6.5], hip: [-13, 6], arm: 12, aw: 2.7, lw: 3 },
  tall: { name: '3등신', head: [12.5, 11.5, -46], sh: [-34.5, 6.5], hip: [-18, 5.8], arm: 15, aw: 2.6, lw: 2.9 },
};
const top = [[-1.06, 0.15], [-1.12, -0.35], [-0.95, -0.85], [-0.55, -1.15], [0, -1.24], [0.55, -1.15], [0.95, -0.85], [1.12, -0.35], [1.06, 0.15]];
const HAIR = {
  bowl: { front: [...top, [0.92, 0.32], [0.84, -0.12], [0.5, -0.02], [0.42, -0.2], [0.1, 0], [-0.02, -0.2], [-0.4, 0], [-0.52, -0.18], [-0.84, -0.06], [-0.92, 0.32]], cut: [[0.42, -0.2, 0.3, -0.6], [-0.02, -0.2, -0.02, -0.6], [-0.52, -0.18, -0.4, -0.6]] },
  long: { back: [[-1.05, -0.5], [1.05, -0.5], [1.22, 0.7], [1.3, 1.7], [1, 2.15], [0.55, 1.95], [-0.55, 1.95], [-1, 2.15], [-1.3, 1.7], [-1.22, 0.7]], front: [...top, [1.1, 0.75], [0.92, 0.85], [0.85, 0], [0.4, -0.15], [0.12, -0.45], [-0.15, -0.08], [-0.62, 0.05], [-0.85, 0], [-0.92, 0.85], [-1.1, 0.75]], cut: [[0.12, -0.45, 0.2, -0.95], [-0.45, -0.05, -0.2, -0.6], [0.6, -0.1, 0.45, -0.6]] },
  spike: { front: [[-1, 0.3], [-1.3, 0.12], [-1.1, -0.1], [-1.48, -0.42], [-1.08, -0.52], [-1.38, -0.98], [-0.9, -0.92], [-0.85, -1.45], [-0.42, -1.16], [-0.05, -1.62], [0.22, -1.18], [0.72, -1.5], [0.76, -1.02], [1.3, -1.06], [1.06, -0.6], [1.46, -0.32], [1.1, -0.08], [1.26, 0.18], [0.98, 0.3], [0.84, -0.12], [0.58, 0.08], [0.42, -0.3], [0.08, 0.06], [-0.1, -0.32], [-0.46, 0.06], [-0.58, -0.25], [-0.86, 0]], cut: [[0.42, -0.3, 0.4, -0.8], [-0.1, -0.32, -0.1, -0.9], [-0.58, -0.25, -0.55, -0.75]] },
  twin: { tail: [[0.85, -0.7], [1.35, -1.02], [1.82, -0.6], [1.95, 0.1], [1.7, 0.75], [1.85, 1.3], [1.35, 1.1], [1.25, 0.4], [1.1, -0.1]], front: [...top, [0.93, 0.5], [0.85, -0.05], [0.45, -0.02], [0.3, -0.22], [0, -0.05], [-0.3, -0.22], [-0.45, -0.02], [-0.85, -0.05], [-0.93, 0.5]], cut: [[0, -1.2, 0, -0.75], [0.3, -0.22, 0.25, -0.6], [-0.3, -0.22, -0.25, -0.6]] },
  bob: { back: [[-1.05, -0.5], [1.05, -0.5], [1.25, 0.6], [1.12, 1.12], [-1.12, 1.12], [-1.25, 0.6]], front: [...top, [1.2, 0.8], [1.02, 1.08], [0.86, 0.95], [0.86, 0.02], [0.55, 0.06], [-0.55, 0.06], [-0.86, 0.02], [-0.86, 0.95], [-1.02, 1.08], [-1.2, 0.8]], cut: [[0.3, 0.05, 0.25, -0.5], [-0.3, 0.05, -0.25, -0.5]] },
  mane: { back: [[-1.05, -0.7], [1.05, -0.7], [1.45, 0.2], [1.22, 0.55], [1.55, 1.05], [1.15, 1.2], [1.3, 1.75], [0.7, 1.55], [-0.7, 1.55], [-1.3, 1.75], [-1.15, 1.2], [-1.55, 1.05], [-1.22, 0.55], [-1.45, 0.2]], front: [...top.slice(0, 4), [-0.2, -1.42], [0.1, -1.2], [0.5, -1.4], ...top.slice(6), [1.2, 0.6], [0.92, 0.5], [0.82, -0.2], [0.35, 0.05], [0.15, -0.6], [-0.2, 0.12], [-0.5, -0.3], [-0.84, -0.05], [-0.92, 0.5], [-1.2, 0.6]], cut: [[0.15, -0.6, 0.1, -1.05], [-0.5, -0.3, -0.45, -0.8]] },
};
const K = '#37211f';
const EYE = {
  open: ['.KK.', 'KWKK', 'KKKK', 'KIIK', '.KK.'], happy: ['....', '.KK.', 'K..K', '....', '....'], shut: ['....', '....', '....', 'K..K', '.KK.'], cool: ['....', 'KKKK', 'KWKK', 'KIIK', '....'],
};
const DOTEYE = { ...EYE, open: ['....', 'KK..', 'KK..', 'KK..', '....'], cool: ['....', '....', 'KK..', 'KK..', '....'] };
const BIGEYE = { ...EYE, open: ['.KKK.', 'KWWKK', 'KWKKK', 'KKKKK', 'KIIIK', '.KKK.'], cool: ['.....', 'KKKKK', 'KWWKK', 'KKKKK', 'KIIIK', '.....'] };
const MOUTH = { smile: ['K..K', '.KK.'], open: ['KRRK', '.RR.'], cat: ['K.K.K', '.K.K.'], cool: ['KKK'] };

export function draw(look, pose = {}, body = 'cozy') {
  const b = BODY[body], s = sheet(), [rx, ry, hy0] = b.head, Q = look.kind ?? {}, skin = look.skin ?? Q.skin ?? '#ffdcba', k = rx / 14.5;
  const { dy = 0, hx = 0, hd = 0, lean = 0, aL = [16, 10], aR = [16, 10], lL = 4, lR = 4, blink = false } = pose;
  const rad = Math.PI / 180, legLen = -b.hip[0] - 1.5, drop = legLen * (1 - Math.max(Math.cos(lL * rad), Math.cos(lR * rad))) + dy;
  const hipY = b.hip[0] + drop, shY = b.sh[0] + drop, X = (y) => lean * (hipY - y) / 14, hY = hy0 + drop + hd, hX = X(hY) + hx, sx = X(shY);
  const hp = (pts, flip = 1) => poly(pts.map(([x, y]) => [hX + x * rx * flip, hY + y * ry])), hs2 = (pts, flip = 1, n = look.hair === 'spike' ? 1 : 2) => hp(soft(pts, n), flip);
  const arm = (side, [t, e]) => { const x0 = sx + side * (b.sh[1] - 1.2), y0 = shY + 3, l = b.arm / 2, x1 = x0 + side * l * Math.sin(t * rad), y1 = y0 + l * Math.cos(t * rad); let x = x1 + side * l * Math.sin((t + e) * rad); const y = y1 + l * Math.cos((t + e) * rad);
    if (y < shY && (x - hX) * side < rx + 3) x = hX + side * (rx + 3); // 올린 손이 얼굴을 가리지 않게 머리 바깥으로 민다
    return { x0, y0, x1, y1, x, y, side }; };
  const leg = (side, t) => ({ x0: side * 3.1, y0: hipY - 1, x: side * 3.1 + side * legLen * Math.sin(t * rad), y: hipY + legLen * Math.cos(t * rad), side });
  const A = [arm(-1, aL), arm(1, aR)], L = [leg(-1, lL), leg(1, lR)], T = look.top, B = look.low, hand = A[1], h = HAIR[look.hair];

  // 등
  if (look.back === 'wings') for (const f of [-1, 1]) { const x = sx + f * 4, y = shY + 5, u = pose.flap ?? 0; s.fill(poly([[x, y - 3], [x + f * 12, y - 15 - u], [x + f * 26, y - 20 - u * 2], [x + f * 31, y - 13 - u * 2], [x + f * 26, y - 7 - u], [x + f * 27, y - 1], [x + f * 21, y + 1], [x + f * 19, y + 7], [x + f * 10, y + 6], [x, y + 3]]), '#e8f4ff'); s.on(poly([[x + f * 8, y - 7], [x + f * 26, y - 16 - u * 2], [x + f * 25, y - 11 - u], [x + f * 9, y - 1]]), '#ffd3ea'); }
  if (look.back === 'cape') s.fill(poly([[sx - 6, shY], [sx + 6, shY], [17 - lean * 2, hipY + 10], [6, hipY + 9], [0, hipY + 11], [-6, hipY + 9], [-17 - lean * 2, hipY + 10]]), look.backC);
  if (look.back === 'tail') s.fill(oval(sx - 9, hipY + 1, 4.5, 4.5), T.c);
  if (h.back && !look.hideHair) { s.fill(hs2(h.back), mix(look.hairC, '#4b2a68', 0.18)); for (const x of [-0.95, -0.55, 0.55, 0.95]) s.on(cap(hX + x * rx, hY + ry * 0.6, hX + x * rx * 1.05, hY + ry * 1.9, 0.6), ramp(look.hairC).lo, false); }
  if (h.tail && !look.hideHair) for (const f of [-1, 1]) { s.fill(hs2(h.tail, f), look.hairC); s.on(cap(hX + f * rx * 1.45, hY - ry * 0.6, hX + f * rx * 1.6, hY + ry * 0.7, 0.6), ramp(look.hairC).lo, false); }

  // 다리, 신발, 아래옷
  for (const l of L) { s.fill(cap(l.x0, l.y0, l.x, l.y - 1, b.lw), B.sock && B.type === 'skirt' ? skin : skin); if (B.sock) s.on(poly([[l.x - 6, l.y - 6], [l.x + 6, l.y - 6], [l.x + 6, l.y + 3], [l.x - 6, l.y + 3]]), B.sock); }
  for (const l of L) {
    const big = look.shoe.big ? 1 : 0;
    s.fill(join(poly([[l.x - 3 - big, l.y - 2.5 - big], [l.x + 3 + big, l.y - 2.5 - big], [l.x + 3 + big, l.y + 2.1], [l.x - 3 - big, l.y + 2.1]]), oval(l.x + l.side * 1.6, l.y + 0.4, 4 + big, 2.6)), look.shoe.c);
    if (look.shoe.sole) s.dot(l.x - 3 + (l.side < 0 ? -2 : 0), l.y + 1, 7, 1, look.shoe.sole);
  }
  if (B.type === 'pants' || B.type === 'wide' || B.type === 'suit') {
    const w = B.type === 'wide' ? 4.7 : 3.4, end = B.type === 'wide' ? 0.6 : -2;
    for (const l of L) { const c = [l.x, l.y + end]; s.fill(poly([[l.x0 - 3.4, l.y0 - 1.5], [l.x0 + 3.4, l.y0 - 1.5], [c[0] + w, c[1]], [c[0] - w, c[1]]]), B.c); if (B.stripe) s.on(poly([[l.x0 + l.side * 2.2 - 0.6, l.y0], [l.x0 + l.side * 2.2 + 0.7, l.y0], [c[0] + l.side * (w - 1.3) + 0.7, c[1]], [c[0] + l.side * (w - 1.3) - 0.6, c[1]]]), B.stripe); if (B.type === 'wide') { s.on(poly([[c[0] - 5, c[1] - 3], [c[0] + 5, c[1] - 3], [c[0] + 5, c[1] - 2], [c[0] - 5, c[1] - 2]]), ramp(B.c).lo, false); } }
    s.fill(poly([[-b.hip[1], hipY - 3], [b.hip[1], hipY - 3], [b.hip[1] + 0.6, hipY + 1.6], [-b.hip[1] - 0.6, hipY + 1.6]]), B.c, { line: false });
  }
  if (B.type === 'skirt') { const e = hipY + (b.hip[0] < -15 ? 6.5 : 5), w = b.hip[1] + 5; s.fill(poly([[-b.hip[1], hipY - 3], [b.hip[1], hipY - 3], [w, e - 1], [w - 3, e], [w - 6, e - 0.6], [0, e], [6 - w, e - 0.6], [3 - w, e], [-w, e - 1]]), B.c); for (const x of [-6, -2, 2, 6]) s.on(cap(x * 0.6, hipY, x * 1.3, e, 0.5), ramp(B.c).lo, false); if (B.trim) s.on(poly([[-14, e - 3], [14, e - 3], [14, e - 2], [-14, e - 2]]), B.trim, false); }

  // 몸통
  const w0 = b.sh[1], w1 = b.hip[1] + 0.6, tall = hipY - shY, at = (x, t) => [sx * (1 - t) + x, shY + tall * t], box = (x, y, w, q) => poly([at(x, y), at(x + w, y), at(x + w, q), at(x, q)]);
  if (T.type === 'coat' || T.type === 'rain') s.fill(poly([[sx - w0, shY], [sx + w0, shY], [w1 + 3, hipY + 5.5], [-w1 - 3, hipY + 5.5]]), T.c);
  else if (T.type === 'baggy') s.fill(poly([[sx - w0 - 1, shY], [sx + w0 + 1, shY], [w1 + 3, hipY + 2.5], [-w1 - 3, hipY + 2.5]]), T.c);
  else s.fill(join(poly([[sx - w0 + 1, shY], [sx + w0 - 1, shY], [w1, hipY + 0.6], [-w1, hipY + 0.6]]), oval(sx * 0.4, hipY - 4.5, w1 + 1.3, 5.6)), T.c);
  if (T.type === 'tee' || T.type === 'baggy') s.on(oval(sx, shY, 3.2, 2.4), skin, false);
  if (T.type === 'tee') { s.on(box(-2, 0.45, 4, 0.8), T.c2); }
  if (T.type === 'baggy') { s.on(box(-9, 0.12, 2.4, 1.3), T.c2); s.on(box(6.6, 0.12, 2.4, 1.3), T.c2); s.art(sx * 0.5 - 3, shY + tall * 0.42, ['CC.CCC', '.C...C', '.C..CC', '.C...C', 'CCCCCC'], { C: T.c2 }); }
  if (T.type === 'school') { s.on(poly([at(-3.5, 0), at(3.5, 0), at(0, 0.6)]), '#ffffff', false); s.on(poly([at(-1, 0.12), at(1.2, 0.12), at(1.6, 0.6), at(0, 0.78), at(-1.4, 0.6)]), T.c2); s.dot(sx * 0.2, hipY - 2, 1, 1, '#f6cf55'); s.dot(sx * 0.4 + 3, shY + 5, 2, 2, '#f6cf55'); }
  if (T.type === 'coat') { s.on(box(-0.5, 0.1, 1, 1.5), ramp(T.c).line, false); for (const t of [0.4, 0.75, 1.1]) { s.dot(sx * (1 - t) - 3, shY + tall * t, 6, 1, '#f1d9a4'); s.dot(sx * (1 - t) - 4, shY + tall * t, 1, 1, '#6b4327'); s.dot(sx * (1 - t) + 3, shY + tall * t, 1, 1, '#6b4327'); } }
  if (T.type === 'rain') { s.on(box(-0.5, 0.05, 1, 1.5), ramp(T.c).lo, false); for (const t of [0.35, 0.8]) s.dot(sx * (1 - t) + 1, shY + tall * t, 1, 1, '#ffffff'); }
  if (T.type === 'cyber') { s.on(poly([at(-7, 0.3), at(0, 0.62), at(7, 0.3), at(7, 0.48), at(0, 0.82), at(-7, 0.48)]), T.c2); s.on(box(-0.6, 0, 1.2, 0.6), ramp(T.c).line, false); }
  if (T.type === 'fairy') { s.on(poly([at(-4, 0), at(4, 0), at(0, 0.35)]), skin, false); s.on(box(-8, 0.72, 16, 0.95), T.c2); s.dot(sx * 0.6 - 1, shY + tall * 0.38, 3, 2, '#ff6fa5'); s.dot(sx * 0.6, shY + tall * 0.38 + 2, 1, 1, '#ff6fa5'); }
  if (T.type === 'leather') { s.on(poly([at(-3.4, 0), at(3.4, 0), at(2.2, 1.1), at(-2.2, 1.1)]), '#f4f0e8'); s.on(poly([at(-3.4, 0), at(-5.4, 0.2), at(-2.4, 0.55)]), ramp(T.c).hi, false); s.on(poly([at(3.4, 0), at(5.4, 0.2), at(2.4, 0.55)]), ramp(T.c).hi, false); s.dot(-5, hipY - 2, 2, 1, '#d9dbe4'); s.dot(4, hipY - 2, 2, 1, '#d9dbe4'); s.art(sx * 0.5 - 2, shY + tall * 0.45, ['R.R', 'RRR', '.R.'], { R: '#d8404f' }); }
  if (T.type === 'bunny') s.on(oval(sx * 0.4, hipY - 3, 4.2, tall * 0.45), '#fff3f5');
  if (T.type === 'award') { s.on(poly([at(-3.2, 0), at(3.2, 0), at(0, 0.75)]), '#ffffff', false); s.art(sx - 3, shY + 1, ['K..KK..K'.slice(0, 7), 'KKKKKKK', 'K..K..K'], { K }); s.tint((x, y, c) => (c !== '#ffffff' && c !== K && (x * 3 + y * 5 + (pose.t ?? 0) * 3) % 17 === 0 ? '#fffbe0' : null)); }

  // 팔
  const sleeve = { tee: 0.5, baggy: 0.75, fairy: 0.35 }[T.type] ?? 1, wide = { baggy: 1.7, coat: 0.9, rain: 1, cyber: 0.7, bunny: 0.6 }[T.type] ?? 0.45;
  for (const a of A) {
    const pts = [cap(a.x0, a.y0, a.x1, a.y1, b.aw), cap(a.x1, a.y1, a.x, a.y, b.aw - 0.2)];
    s.fill(join(...pts, oval(a.x, a.y, b.aw + 0.1, b.aw + 0.1)), T.type === 'bunny' ? T.c : skin);
    const r = b.aw + wide, low = (n) => [a.x1 + (a.x - a.x1) * n, a.y1 + (a.y - a.y1) * n];
    if (T.type !== 'bunny') s.fill(sleeve <= 0.5 ? cap(a.x0, a.y0, a.x0 + (a.x1 - a.x0) * sleeve * 1.7, a.y0 + (a.y1 - a.y0) * sleeve * 1.7, r) : join(cap(a.x0, a.y0, a.x1, a.y1, r - 0.3, r), cap(a.x1, a.y1, ...low(sleeve === 1 ? 0.62 : 0.2), r)), T.c);
    if (T.type === 'cyber') s.on(oval(...low(0.5), 2.2, 2.2), T.c2);
    if (look.glow) s.dot(a.x - 1, a.y - 2, 3, 1, look.glow);
  }
  if (look.neck === 'chain') { for (const x of [-4, -3, 3, 4]) s.dot(sx + x, shY + 1 + (Math.abs(x) === 3 ? 1 : 0), 1, 1, '#f6cf55'); s.art(sx - 2, shY + 3, ['.GGG.', 'GGHGG', 'GHGGG', '.GGG.'], { G: '#e8b52f', H: '#fff3b0' }); }
  if (look.neck === 'scarf') { s.fill(poly([[sx - 7, shY - 2], [sx + 7, shY - 2], [sx + 7, shY + 3], [sx - 7, shY + 3]]), '#d8483f'); s.fill(poly([[sx + 2, shY + 1], [sx + 6, shY + 1], [sx + 7, shY + 11], [sx + 3, shY + 11]]), '#d8483f'); s.on(box(-9, 0.45, 18, 0.55), '#fff3e0'); }

  const held = () => {
    const { x, y } = hand, up = y < shY + 2;
    if (look.hand === 'cdp') { s.fill(oval(x + 1, y + 1, 4.6, 4.6), '#b9c8de'); s.on(oval(x + 1, y + 1, 2, 2), '#f1f6fb'); s.dot(x, y, 2, 2, '#6f86a8'); }
    if (look.hand === 'balloon') { const bx = x + (up ? 3 : 9) - lean * 0.8, by = up ? y - 23 : y - 31; for (let i = 0; i < 20; i++) s.dot(x + (bx - x) * i / 20, y - i, 1, 1, '#8c6f7c'); s.fill(oval(bx, by, 7, 8), look.handC); s.dot(bx - 4, by - 4, 2, 3, '#ffffff'); }
    if (look.hand === 'stick') { s.fill(cap(x, y + 2, x + 1, y - 5, 1.3), '#ffffff'); s.fill(oval(x + 1, y - 9, 4.8, 4.8), look.handC); s.art(x - 1, y - 11, ['W.W', 'WWW', '.W.'], { W: '#ffffff' }); }
    if (look.hand === 'mic') { s.fill(cap(x, y + 1, x + (up ? 0 : -1), y - 5, 1.6), '#3c3745'); s.fill(oval(x + (up ? 0 : -1), y - 7, 3, 3), '#d9dbe4'); }
    if (look.hand === 'trophy') { s.fill(poly([[x - 5, y - 11], [x + 5, y - 11], [x + 3, y - 4], [x + 1, y - 2], [x + 3, y + 1], [x - 3, y + 1], [x - 1, y - 2], [x - 3, y - 4]]), '#f3c23c'); s.dot(x - 2, y - 9, 1, 4, '#fffbe0'); }
    if (look.hand === 'guitar') { const g = [sx * 0.4 - 1, hipY - 3], n = [A[0].x, A[0].y]; const u = n[0] - g[0], v = n[1] - g[1], q = Math.hypot(u, v) || 1, e = [g[0] + u / q * 21, g[1] + v / q * 21]; s.fill(cap(...g, ...e, 1.5), '#6b3f2a'); s.fill(cap(...e, e[0] + u / q * 3, e[1] + v / q * 3, 2.3), '#2f2530'); s.fill(join(oval(g[0] + 3, g[1] + 1, 6, 5.4), poly([[g[0], g[1]], [g[0] - 5, g[1] - 7], [g[0] + 1, g[1] - 4]]), poly([[g[0] - 2, g[1] + 2], [g[0] - 7, g[1] + 6], [g[0] + 2, g[1] + 6]])), '#e0374a'); s.dot(g[0] + 1, g[1] - 1, 2, 5, '#fff3e0'); s.dot(g[0] + 5, g[1], 2, 2, '#2f2530'); for (const a of [A[1]]) s.fill(oval(a.x, a.y, b.aw, b.aw), skin); s.fill(oval(n[0], n[1], b.aw, b.aw), skin); }
  };
  const upHand = hand.y < shY + 2;
  if (!upHand || look.hand === 'guitar') held();

  // 머리와 얼굴
  if (Q.ears) Q.ears(s, { hX, hY, rx, ry, oval, poly, look, pose });
  if (!look.hideHair && !Q.noEar) for (const f of [-1, 1]) s.fill(oval(hX + f * rx * 1, hY + ry * 0.28, 2.6 * k, 3 * k), skin);
  s.fill(join(...(Q.head ?? [[0, -0.05, 1, 0.95], [0, 0.3, 0.93, 0.7]]).map(([x, y, a, c]) => oval(hX + x * rx, hY + y * ry, a * rx, c * ry))), skin);
  if (!look.hideHair) s.on(poly(soft(h.front, 2).map(([x, y]) => [hX + x * rx, hY + y * ry + 1.6])), mix(skin, '#e09a80', 0.45), false);
  const ex = Math.round(hX), ey = Math.round(hY + ry * (Q.ey ?? 0.14)), expr = blink && look.expr !== 'happy' ? 'shut' : look.expr ?? 'open', iris = look.eye ?? '#8a5a3a';
  const pal = { K, W: '#ffffff', I: iris, L: mix(iris, '#fff2c8', 0.5) }, gap = Q.gap ?? Math.round(3.6 * k), E = Q.eyes ?? (look.eyes === 'dot' ? DOTEYE : look.eyes === 'big' ? BIGEYE : EYE), ew = E[expr][0].length, brow = ramp(look.hairC).line;
  s.art(ex - gap - ew + (look.eyes === 'dot' && ew === 4 ? 2 : 0) * (expr === 'open' || expr === 'cool' ? 1 : 0), ey, E[expr], pal); s.art(ex + gap, ey, E[expr === 'open' && look.wink ? 'happy' : expr], pal, Boolean(Q.mirror));
  if (Q.brow) { s.art(ex - gap - ew, ey - Q.brow.length - 1, Q.brow, { K: brow }); s.art(ex + gap + ew - Q.brow[0].length, ey - Q.brow.length - 1, Q.brow, { K: brow }, true); }
  else if (!Q.eyes && (look.hair !== 'bowl' || look.hideHair)) { s.dot(ex - gap - 3, ey - 2, 3, 1, brow); s.dot(ex + gap, ey - 2, 3, 1, brow); }
  if (Q.muzzle) Q.muzzle(s, { ex, ey, oval, look });
  if (look.lash && expr !== 'happy' && !Q.noLash) { s.dot(ex - gap - ew - 1, ey + (expr === 'shut' ? 3 : 1), 1, 1, K); s.dot(ex + gap + ew, ey + (expr === 'shut' ? 3 : 1), 1, 1, K); }
  if (Q.blush) for (const f of [-1, 1]) s.art(f < 0 ? ex - gap - ew - Q.blushX - Q.blush[0].length + 2 : ex + gap + ew + Q.blushX - 2, ey + Q.blushY, Q.blush, { P: '#ffa08c', D: '#ea7566', L: '#ffc0a8' }, f > 0);
  else for (const x of [ex - gap - 8, ex + gap + 5]) { s.dot(x + 0, ey + 5, 3, 1, '#ff9f8a'); s.dot(x + 1, ey + 6, 2, 1, '#ff9f8a'); }
  const MM = Q.mouth ?? MOUTH, mouth = MM[pose.sing || look.mouth === 'open' ? 'open' : 'smile']; s.art(ex - Math.floor(mouth[0].length / 2), ey + (Q.my ?? 7), mouth, { W: '#ffffff', T: '#ff9c94',  K: '#94473d', R: '#cf4f49' });
  if (look.face === 'visor') { s.fill(poly([[hX - rx - 1, ey - 1.5], [hX + rx + 1, ey - 1.5], [hX + rx, ey + 5], [hX + 2, ey + 5], [hX, ey + 3.5], [hX - 2, ey + 5], [hX - rx, ey + 5]]), '#38d6e8'); s.tint((x, y, c) => ((x + y + 96 + (pose.t ?? 0) * 4) % 24 < 3 ? '#e9ffff' : null)); }
  if (look.face === 'shades') { s.fill(join(poly([[ex - gap - 6, ey + 1], [ex - gap + 1.5, ey + 1], [ex - gap, ey + 7], [ex - gap - 5, ey + 7]]), poly([[ex + gap - 1.5, ey + 1], [ex + gap + 6, ey + 1], [ex + gap + 5, ey + 7], [ex + gap, ey + 7]]), poly([[ex - 4, ey + 1], [ex + 4, ey + 1], [ex + 4, ey + 3], [ex - 4, ey + 3]])), '#3a2f48'); s.dot(ex - gap - 4, ey + 3, 2, 1, '#b9a5d8'); s.dot(ex + gap + 1, ey + 3, 2, 1, '#b9a5d8'); }
  if (look.face === 'band') { s.fill(poly([[ex + gap + 3, ey + 7], [ex + gap + 8, ey + 5], [ex + gap + 9, ey + 8], [ex + gap + 4, ey + 10]]), '#f3cf9b'); }

  if (!look.hideHair) {
    const hs = ramp(look.hairC); s.fill(hs2(h.front), look.hairC);
    for (const [x0, y0, x1, y1] of h.cut) s.on(cap(hX + x0 * rx, hY + y0 * ry, hX + x1 * rx, hY + y1 * ry, 0.7), hs.lo, false);
    s.tint((x, y) => { const u = (x + 0.5 - hX) / rx, v = (y + 0.5 - hY) / ry, line = -0.92 + u * u * 0.42; return u > -0.7 && u < 0.1 && v > line && v < line + 0.13 ? hs.hi : null; });
    if (look.streak) s.on(hp([[-0.5, -1.1], [-0.2, -1.2], [-0.35, 0.2], [-0.7, 0.2]]), look.streak);
    if (h.tail) for (const f of [-1, 1]) s.fill(oval(hX + f * rx * 0.98, hY - ry * 0.72, 2.6, 2.6), look.tie ?? '#ff6fa5');
  }
  if (Q.top && !look.hideHair && !look.hat) Q.top(s, { hX, hY, rx, ry, oval, poly, look, pose });
  // 머리에 쓰는 것
  const hat = look.hat, c = look.hatC;
  if (hat === 'cap') { s.fill(hp([[-1.1, -0.42], [-1.08, -0.95], [-0.6, -1.4], [0, -1.5], [0.6, -1.4], [1.08, -0.95], [1.1, -0.42]]), c); s.on(hp([[-0.42, -1.2], [0.42, -1.2], [0.42, -0.6], [-0.42, -0.6]]), '#ffffff'); s.art(hX - 1, hY - ry * 1.02, ['R.R', 'RRR', '.R.'], { R: '#e0374a' }); s.fill(hp([[-1.2, -0.52], [0, -0.66], [1.2, -0.52], [1.45, -0.2], [0, -0.34], [-1.45, -0.2]]), mix(c, '#1d1022', 0.25)); }
  if (hat === 'phones') { s.fill({ bb: hp([[-1.4, -1.7], [1.4, 0]]).bb, f: (x, y) => { const u = (x - hX) / rx, v = (y - hY) / ry, r = Math.hypot(u / 1.2, v / 1.42); return v < 0.05 && r <= 1.02 && r > 0.86; } }, c); for (const f of [-1, 1]) { s.fill(oval(hX + f * rx * 1.13, hY + ry * 0.18, 3.6 * k, 5 * k), look.hatC2 ?? c); s.dot(hX + f * rx * 1.13 - 1, hY + ry * 0.05, 2, 3, '#ffffff'); } }
  if (hat === 'rainhood') { const o = hp([[-1.2, 0.6], [-1.28, -0.4], [-0.9, -1.15], [0, -1.5], [0.9, -1.15], [1.28, -0.4], [1.2, 0.6]]), q = hp([[-0.96, 0.75], [-0.98, -0.3], [-0.6, -0.72], [0.6, -0.72], [0.98, -0.3], [0.96, 0.75]]); s.fill({ bb: o.bb, f: (x, y) => o.f(x, y) && !q.f(x, y) }, c); }
  if (hat === 'bunny') { for (const f of [-1, 1]) { const ear = pose.ear ?? 0; s.fill(poly([[hX + f * 3, hY - ry], [hX + f * (3 + ear), hY - ry - 13], [hX + f * (6 + ear), hY - ry - 16], [hX + f * (10 + ear), hY - ry - 13], [hX + f * 10, hY - ry + 1]]), c); s.on(poly([[hX + f * 5, hY - ry], [hX + f * (5.4 + ear), hY - ry - 12], [hX + f * (8 + ear), hY - ry - 12], [hX + f * 8, hY - ry]]), '#ff9dba', false); } const o = join(oval(hX, hY - 0.5, rx * 1.2, ry * 1.18)), q = oval(hX, hY + ry * 0.22, rx * 0.93, ry * 0.82); s.fill({ bb: o.bb, f: (x, y) => o.f(x, y) && !q.f(x, y) }, c); s.fill(hp([[-0.5, -0.68], [0.55, -0.68], [0.4, -0.2], [0.2, -0.42], [0, -0.12], [-0.2, -0.4], [-0.42, -0.18]]), look.hairC); }
  if (hat === 'crown') { s.fill(hp([[-0.55, -1.05], [-0.68, -1.7], [-0.32, -1.38], [0, -1.92], [0.32, -1.38], [0.68, -1.7], [0.55, -1.05]]), '#f6c437'); s.dot(hX - 1, hY - ry * 1.3, 2, 2, '#ff5f7e'); s.dot(hX - 6 * k, hY - ry * 1.22, 1, 1, '#5fd0e8'); s.dot(hX + 5 * k, hY - ry * 1.22, 1, 1, '#5fd0e8'); }
  if (hat === 'tiara') { s.fill(hp([[-0.72, -0.9], [-0.66, -1.42], [-0.32, -1.24], [0, -1.8], [0.32, -1.24], [0.66, -1.42], [0.72, -0.9], [0, -1.05]]), '#ffdf7a'); s.dot(hX - 1, hY - ry * 1.25, 2, 2, '#ff6fa5'); }
  if (hat === 'bandana') { s.fill(hp([[-1.1, -0.4], [-1.05, -0.85], [1.05, -0.85], [1.1, -0.4], [0, -0.52]]), c); s.tint((x, y) => ((x + y) % 5 === 0 && (x - y) % 3 === 0 ? '#ffffff' : null)); s.fill(poly([[hX + rx, hY - ry * 0.7], [hX + rx + 6, hY - ry * 0.95], [hX + rx + 5, hY - ry * 0.45], [hX + rx + 7, hY - ry * 0.15], [hX + rx, hY - ry * 0.45]]), c); }
  if (hat === 'headset') { s.dot(hX - rx * 1.05, hY + ry * 0.45, 2, 1, '#3c3745'); for (let i = 0; i < 6; i++) s.dot(hX - rx + i, hY + ry * 0.5 + i * 0.4, 1, 1, '#3c3745'); s.dot(hX - rx + 6, hY + ry * 0.62, 2, 2, '#ff6fa5'); }
  if (look.plugs) for (const f of [-1, 1]) { s.dot(hX + f * rx - 1, hY + ry * 0.4, 2, 2, '#ffffff'); for (let i = 0; i < 9; i++) s.dot(hX + f * (rx - i * 0.9), hY + ry * 0.55 + i, 1, 1, '#ffffff'); }
  if (upHand && look.hand !== 'guitar') { held(); s.fill(oval(hand.x, hand.y, b.aw, b.aw), T.type === 'bunny' ? T.c : skin); }
  s.edge();
  // 가장 높은 등급은 몸 둘레에서 빛난다
  if (look.aura) { const t = pose.t ?? 0; for (let i = 0; i < 9; i++) { const a = i * 2.4 + 0.3, r = 26 + (i * 7) % 9, x = Math.cos(a) * r, y = -32 + Math.sin(a) * r * 1.05, on = (t + i * 3) % 8; if (on < 5) { const n = on === 2 ? 2 : 1, col = look.aura[i % look.aura.length]; s.dot(x - n, y, n * 2 + 1, 1, col); s.dot(x, y - n, 1, n * 2 + 1, col); if (n > 1) s.dot(x, y, 1, 1, '#ffffff'); } } }
  return s.px;
}

const loop = (n, run) => Array.from({ length: n }, (_, t) => ({ t, ...run(t) }));
const sq = (t) => (t % 4 < 2 ? 0 : 1);
export const DANCE = {
  idle: { name: '가만히', ms: 230, frames: loop(16, (t) => ({ hd: t % 8 < 4 ? 0 : 1, aL: [16, t % 8 < 4 ? 10 : 6], aR: [16, t % 8 < 4 ? 10 : 6], blink: t === 13, flap: t % 8 < 4 ? 0 : 2 })) },
  wave: { name: '풍선 흔들기', ms: 120, frames: loop(8, (t) => { const v = Math.sin(t / 8 * 2 * Math.PI); return { lean: v * 3, hx: v * 1.5, aL: [122 - v * 16, 14], aR: [122 + v * 16, 14], lL: 8 + v * 8, lR: 8 - v * 8, dy: sq(t), sing: t > 3, flap: sq(t) * 2 }; }) },
  disco: { name: '찌르기', ms: 130, frames: loop(8, (t) => { const up = t < 4, j = t % 4 === 0 ? -14 : 0; return { lean: up ? -2 : 2, hx: up ? 1 : -1, aR: up ? [126 + j, 0] : [30 + j, -60], aL: up ? [35, 90] : [55 + j, 70], lL: up ? 16 : 4, lR: up ? 4 : 16, dy: t % 4 === 0 ? 1 : 0, sing: !up, flap: up ? 2 : 0 }; }) },
  hop: { name: '방방 뛰기', ms: 100, frames: loop(8, (t) => { const y = [2, 0, -5, -8, -8, -5, 0, 2][t]; return { dy: y, hd: y > 0 ? 1 : 0, aL: y < 0 ? [118, 16] : [40, 40], aR: y < 0 ? [118, 16] : [40, 40], lL: y < -4 ? 20 : 6, lR: y < -4 ? 20 : 6, sing: y < 0, ear: y < 0 ? 1 : 3, flap: y < 0 ? 0 : 3 }; }) },
  techno: { name: '도리도리', ms: 85, frames: loop(8, (t) => { const v = [0, 3, 0, -3][t % 4]; return { hx: v, aL: [38, 95 + (t % 2) * 14], aR: [38, 95 + ((t + 1) % 2) * 14], lL: t < 4 ? 14 : 4, lR: t < 4 ? 4 : 14, dy: t % 2 }; }) },
  strum: { name: '기타 치기', ms: 110, frames: loop(8, (t) => ({ hd: [0, 2, 3, 1][t % 4], aL: [66, 20], aR: [22, t % 2 ? -52 : -30], lL: 16, lR: 16, lean: t < 4 ? -1.5 : 1, sing: t > 3 })) },
  award: { name: '수상 소감', ms: 150, frames: loop(8, (t) => ({ aR: [122 + (t % 2) * 6, 4], aL: [30, 95], dy: t % 4 === 0 ? 1 : 0, hx: t < 4 ? 0 : 1, lL: 7, lR: 7, sing: t % 4 > 1 })) },
};
const white = '#fbf7f0';
export const LOOKS = [
  { id: 'basic', name: '처음 옷', rank: '기본', note: '누구나 이 차림으로 시작', hair: 'bowl', hairC: '#6a4634', top: { type: 'tee', c: white, c2: '#8fc7cf' }, low: { type: 'pants', c: '#5b7fb5' }, shoe: { c: white, sole: '#c9c0b4' }, dance: 'wave' },
  { id: 'school', name: '야자 끝나고', rank: 'C', note: '교복, 이어폰, CD 플레이어', hair: 'long', hairC: '#3d2c35', lash: 1, eye: '#7a5aa8', top: { type: 'school', c: '#3f527f', c2: '#d8404f' }, low: { type: 'skirt', c: '#6f7fa8', sock: white, trim: '#dfe5f2' }, shoe: { c: '#5a3a30' }, hand: 'cdp', plugs: 1, dance: 'wave' },
  { id: 'coat', name: '첫눈 오는 날', rank: 'C', note: '떡볶이 코트와 빨간 목도리', hair: 'bob', hairC: '#7a4f38', expr: 'happy', top: { type: 'coat', c: '#c99a62' }, low: { type: 'pants', c: '#4c4660' }, shoe: { c: '#7a5038', big: 1 }, neck: 'scarf', dance: 'wave' },
  { id: 'fan', name: '우비 팬클럽', rank: 'B', note: '공연장 맨 앞줄의 우비와 풍선', hair: 'bowl', hairC: '#4a342e', expr: 'open', mouth: 'open', top: { type: 'rain', c: '#ffd84a' }, low: { type: 'pants', c: '#5b7fb5' }, shoe: { c: '#f2f2f2', sole: '#b9b9c4' }, hat: 'rainhood', hatC: '#ffd84a', hand: 'balloon', handC: '#ffffff', dance: 'wave' },
  { id: 'hiphop', name: '힙합 전사', rank: 'B', note: '운동장을 쓸고 다닌 통바지', hair: 'spike', hairC: '#e6b04e', expr: 'cool', mouth: 'cool', top: { type: 'baggy', c: '#e0483f', c2: '#ffffff' }, low: { type: 'wide', c: '#4a6fa5' }, shoe: { c: '#f6d9a0', big: 1, sole: '#8a6238' }, neck: 'chain', hat: 'bandana', hatC: '#3f63b5', face: 'band', dance: 'disco' },
  { id: 'cyber', name: '세기말 사이버', rank: 'A', note: '1999년에 상상한 미래', hair: 'spike', hairC: '#b9c4ea', streak: '#ff5fb0', top: { type: 'cyber', c: '#cfd6ea', c2: '#38d6e8' }, low: { type: 'wide', c: '#3c3a5c', stripe: '#38d6e8' }, shoe: { c: '#cfd6ea', big: 1, sole: '#38d6e8' }, face: 'visor', glow: '#ff5fb0', hat: 'phones', hatC: '#6a6f96', hatC2: '#ff5fb0', dance: 'techno' },
  { id: 'rock', name: '합주실 로커', rank: 'A', note: '빨간 기타와 사자 머리', hair: 'mane', hairC: '#c4442f', expr: 'cool', eye: '#4f8a6a', mouth: 'open', top: { type: 'leather', c: '#3a3344' }, low: { type: 'pants', c: '#2f2b3a' }, shoe: { c: '#3a2f3a', big: 1, sole: '#d9dbe4' }, hand: 'guitar', dance: 'strum' },
  { id: 'bunny', name: '토끼 잠옷', rank: 'A', note: '머리부터 발끝까지 토끼', hair: 'bowl', hairC: '#8a5a40', hideHair: 1, expr: 'open', mouth: 'cat', top: { type: 'bunny', c: '#ffc3d3' }, low: { type: 'suit', c: '#ffc3d3' }, shoe: { c: '#ffc3d3', big: 1 }, hat: 'bunny', hatC: '#ffc3d3', back: 'tail', dance: 'hop' },
  { id: 'fairy', name: '요정 데뷔 무대', rank: 'S', note: '날개가 움직이고 별이 반짝임', hair: 'twin', hairC: '#ff9ec4', lash: 1, eye: '#d8568f', mouth: 'open', top: { type: 'fairy', c: '#ffffff', c2: '#ffb3d2' }, low: { type: 'skirt', c: '#ffc4dd', trim: '#ffffff' }, shoe: { c: '#ffffff', sole: '#ffb3d2' }, hat: 'tiara', back: 'wings', hand: 'stick', handC: '#ff7fb5', aura: ['#ff9ecb', '#ffe27a', '#a8e6ff'], dance: 'hop' },
  { id: 'award', name: '연말 대상', rank: 'S', note: '금빛 정장, 망토, 트로피', hair: 'spike', hairC: '#4a3550', eye: '#b98a2f', wink: 1, top: { type: 'award', c: '#f0b93a' }, low: { type: 'pants', c: '#f0b93a', stripe: '#fff0b0' }, shoe: { c: '#3a2f48', sole: '#f6cf55' }, hat: 'crown', back: 'cape', backC: '#b8344f', hand: 'trophy', aura: ['#ffe27a', '#fff6c8', '#ffc04a'], dance: 'award' },
];

// 뽑기에서 나오는 조각. 한 벌에서 어떤 부분을 가져오는지 적는다
const PART = { hair: ['hair', 'hairC', 'streak', 'tie', 'eye', 'lash'], hat: ['hat', 'hatC', 'hatC2', 'hideHair', 'plugs'], face: ['face', 'expr', 'wink', 'mouth'], top: ['top', 'glow', 'neck'], low: ['low'], shoe: ['shoe'], hand: ['hand', 'handC'], back: ['back', 'backC'], dance: ['dance'] };
export const SLOT = { hair: '헤어', hat: '모자', face: '표정', top: '윗옷', low: '아래옷', shoe: '신발', hand: '손', back: '등', dance: '춤' };
const NAMES = { school: { hair: '긴 생머리', hat: '줄 이어폰', top: '교복 재킷', low: '교복 치마', hand: 'CD 플레이어' }, coat: { hair: '단발머리', face: '눈웃음', top: '떡볶이 코트', shoe: '털 부츠' }, fan: { hat: '우비 모자', top: '노란 우비', hand: '하얀 풍선', dance: '풍선 흔들기' }, hiphop: { hair: '삐죽 금발', hat: '두건', face: '반창고', top: '박스 티', low: '통바지', shoe: '워커', dance: '찌르기' }, cyber: { hair: '은발 브리지', hat: '네온 헤드폰', face: '사이버 고글', top: '은색 점퍼', low: '네온 통바지', shoe: '우주 부츠', dance: '도리도리' }, rock: { hair: '사자 머리', top: '가죽 재킷', hand: '빨간 기타', dance: '기타 치기' }, bunny: { hat: '토끼 모자', face: '고양이 입', top: '토끼 잠옷', low: '토끼 바지', back: '토끼 꼬리', dance: '방방 뛰기' }, fairy: { hair: '분홍 양 갈래', hat: '요정 티아라', top: '무대 원피스', low: '무대 치마', hand: '하트 응원봉', back: '요정 날개' }, award: { hat: '대상 왕관', top: '금빛 재킷', low: '금빛 바지', hand: '트로피', back: '붉은 망토', dance: '수상 소감' } };
export const PIECES = LOOKS.flatMap((look) => Object.entries(NAMES[look.id] ?? {}).map(([slot, name]) => ({ id: look.id, set: look.name, rank: look.rank, slot, name, wear: Object.fromEntries(PART[slot].map((k) => [k, look[k]])) })));

// 성격이 다른 여섯 캐릭터. 몸과 옷은 같고 얼굴만 다르다
const none = ['..'];
const tuft = (c) => (s, { hX, hY, rx, ry, poly, look, pose }) => { const w = pose.hd ? 1 : 0; s.fill(poly([[hX - 2, hY - ry * 1.02], [hX - 3 - w, hY - ry - 6], [hX, hY - ry - 4], [hX + 3 + w, hY - ry - 8], [hX + 3, hY - ry * 1.02]]), look.hairC); };
const animal = (ear) => (s, { hX, hY, rx, ry, oval, poly, look }) => { const c = look.skin; for (const f of [-1, 1]) {
  if (ear === 'bear') { s.fill(oval(hX + f * rx * 0.72, hY - ry * 0.85, 5, 5), c); s.on(oval(hX + f * rx * 0.72, hY - ry * 0.8, 2.6, 2.6), '#f3b9a0', false); }
  if (ear === 'cat') { s.fill(poly([[hX + f * 4, hY - ry * 0.8], [hX + f * 12.5, hY - ry * 1.5], [hX + f * 14.5, hY - ry * 0.4]]), c); s.on(poly([[hX + f * 7.5, hY - ry * 0.8], [hX + f * 11.8, hY - ry * 1.25], [hX + f * 12.6, hY - ry * 0.6]]), '#f3b9a0', false); }
  if (ear === 'dog') s.fill(poly([[hX + f * 8, hY - ry * 0.95], [hX + f * 15, hY - ry * 0.8], [hX + f * 19, hY + 2], [hX + f * 16, hY + 5], [hX + f * 12, hY]]), '#8a5a3c'); } };
export const KINDS = {
  mochi: { name: '찹쌀떡', desc: '볼이 말랑하고 눈이 멀찍한 순둥이. 멍하니 있는 게 매력입니다.', skin: '#ffe6d0', head: [[0, -0.1, 1, 0.9], [0, 0.36, 1.13, 0.66]], noEar: 1, noLash: 1, ey: 0.4, gap: 5, my: 2, mirror: 1,
    eyes: { open: ['KK', 'KK', 'KK'], happy: ['.K.', 'K.K', '...'], shut: ['...', 'KKK', '...'], cool: ['..', 'KK', 'KK'] }, mouth: { smile: ['K.K.K', '.K.K.'], open: ['.KK.', 'KRRK', '.KK.'] }, blush: ['.PPP.', 'PPPPP', '.PPP.'], blushX: 0, blushY: 3 },
  brat: { name: '개구쟁이', desc: '굵은 눈썹, 빠진 앞니, 까진 볼. 골목에서 제일 먼저 뛰어나오던 아이입니다.', skin: '#fbd0a4', head: [[0, 0, 1, 0.95], [0, 0.34, 1.07, 0.66]], noLash: 1, ey: 0.24, gap: 3, my: 6, mirror: 1, brow: ['.KKKK', 'KKKK.'],
    eyes: { open: ['.KK.', 'KWKK', 'KKKK', '.KK.'], happy: ['....', '.KK.', 'K..K', '....'], shut: ['....', '....', 'K..K', '.KK.'], cool: ['.KK.', 'KWKK', 'KKKK', '.KK.'] }, mouth: { smile: ['KKKKKKKK', 'KWWKWWWK', '.KRTTRK.', '..KKKK..'], open: ['KKKKKKKK', 'KWWKWWWK', 'KRRRRRRK', '.KRTTRK.', '..KKKK..'] }, blush: ['PDPDP', 'DPDP.'], blushX: 0, blushY: 5, top: tuft() },
  sleepy: { name: '잠꾸러기', desc: '반쯤 감긴 눈과 뻗친 머리. 노래가 나와야 겨우 움직입니다.', skin: '#ffe0c4', head: [[0, -0.05, 1, 0.93], [0, 0.36, 1.08, 0.65]], noLash: 1, ey: 0.34, gap: 4, my: 6, mirror: 1, brow: ['KKK'],
    eyes: { open: ['KKKKK', '.KKK.', '.KKK.'], happy: ['.KKK.', 'K...K', '.....'], shut: ['.....', 'K...K', '.KKK.'], cool: ['KKKKK', '.KKK.', '.....'] }, mouth: { smile: ['KK'], open: ['.KKK.', 'KRRRK', 'KRTRK', '.KKK.'] }, blush: ['PPPP', 'PPPP'], blushX: 0, blushY: 4, top: tuft() },
  sol: { name: '솔방울 꼬마', desc: '머리에 솔방울이 달린 숲속 아이. 솔방울을 모으는 게임의 주인공이라는 이야기가 바로 생깁니다.', skin: '#ffdfbd', head: [[0, -0.1, 1, 0.9], [0, 0.36, 1.1, 0.66]], noEar: 1, noLash: 1, ey: 0.3, gap: 4, my: 4, mirror: 0,
    eyes: { open: ['.K.', 'KWK', 'KKK', '.K.'], happy: ['.K.', 'K.K', 'K.K', '...'], shut: ['...', '...', 'K.K', '.K.'], cool: ['.K.', 'KWK', 'KKK', '.K.'] }, mouth: { smile: ['K..K', '.KK.'], open: ['KKKK', 'KRRK', '.KK.'] }, blush: ['.PP.', 'PPPP', '.PP.'], blushX: 0, blushY: 3,
    top: (s, { hX, hY, ry, oval, pose }) => { const w = pose.hd ? 1 : 0, x0 = Math.round(hX) + 4, y0 = Math.round(hY - ry * 1.28);
      for (const [dx, dy] of [[-13, -1], [-12, -5], [-9, -8], [10, 3], [12, 0]]) for (let i = 2; i < 12; i++) s.dot(x0 + dx * i / 12, y0 + 3 + (dy + w) * i / 12, 1, 1, i < 6 ? '#4f7f4c' : '#76a866');
      s.fill(oval(x0, y0, 6.4, 6.8), '#a06f4b'); s.tint((x, y) => { const v = y - y0 + 8, row = Math.floor(v / 3), u = (x - x0 + 40 + (row % 2) * 2) % 4; return v % 3 === 2 ? (u === 1 ? null : '#6e4630') : v % 3 === 0 && u === 1 ? '#d3a273' : null; }); } },
  animal: { name: '동물 친구', desc: '사람 대신 강아지, 고양이, 곰. 누구 얼굴도 아니라서 다 같이 좋아하기 쉽고, 종류 자체가 뽑기가 됩니다.', head: [[0, -0.05, 1, 0.93], [0, 0.34, 1.1, 0.66]], noEar: 1, noLash: 1, ey: 0.22, gap: 5, my: 6, mirror: 1,
    eyes: { open: ['KK', 'KK', 'KK'], happy: ['.K.', 'K.K', '...'], shut: ['...', 'KKK', '...'], cool: ['KK', 'KK', 'KK'] }, mouth: { smile: ['K..K..K', '.KK.KK.'], open: ['K.KKK.K', '.KRRRK.', '..KTK..'] }, blush: ['PPP', 'PPP'], blushX: 0, blushY: 4,
    ears: (s, o) => animal(o.look.ear)(s, o), muzzle: (s, { ex, ey, oval, look }) => { if (look.ear === 'cat') { s.on(oval(ex - 2.5, ey + 6.5, 3.6, 3), look.snout ?? '#fff6e6', false); s.on(oval(ex + 2.5, ey + 6.5, 3.6, 3), look.snout ?? '#fff6e6', false); for (const f of [-1, 1]) for (const y of [2, 5]) s.dot(f < 0 ? ex - 17 : ex + 14, ey + y, 3, 1, '#8a6a62'); s.dot(ex - 1, ey + 4, 2, 1, '#c9665e'); return; }
      s.on(oval(ex, ey + 6, 7, 5), look.snout ?? '#fff6e6', false); s.dot(ex - 2, ey + 3, 4, 2, '#4a2f2a'); s.dot(ex - 1, ey + 5, 2, 1, '#4a2f2a'); } },
  doll: { name: '헝겊 인형', desc: '단추 눈과 꿰맨 자국. 오래 안고 잔 인형 같아서 낡을수록 정이 듭니다.', skin: '#f3dcb8', head: [[0, -0.05, 1, 0.93], [0, 0.34, 1.09, 0.66]], noEar: 1, noLash: 1, ey: 0.24, gap: 4, my: 7, mirror: 1,
    eyes: { open: ['.KKK.', 'KKWKK', 'KWKWK', 'KKWKK', '.KKK.'], happy: ['.....', '.KKK.', 'K...K', '.....', '.....'], shut: ['.....', 'K...K', '.KKK.', '.....', '.....'], cool: ['.KKK.', 'KKWKK', 'KWKWK', 'KKWKK', '.KKK.'] }, mouth: { smile: ['K.K.K.K', '.KKKKK.'], open: ['KKKKKKK', '.KRRRK.', '..KKK..'] }, blush: ['PLPL', 'LPLP', 'PLPL'], blushX: 0, blushY: 5,
    muzzle: (s, { ex, ey }) => { for (let i = 0; i < 5; i++) s.dot(ex + 11, ey - 7 + i * 2, i % 2 ? 3 : 1, 1, '#b0754f'); } },
};
