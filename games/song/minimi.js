// 내 캐릭터(미니미). 부위마다 따로 고르고, 자세를 받아 그린다. 모두 직접 그린 그림이다.
// 여기서는 굵은 선의 그림(SVG)만 만들고, 화면에서 pixel.js가 도트로 찍는다. 발바닥 가운데가 (100, 180)이다.
// 그리는 규칙: 머리는 크게, 팔다리는 짧고 뭉툭하게(늘이지 않는다). 눈코입은 작게 낮은 곳에 두고, 소품이 눈과 입을 가리지 않게 한다. 기본 몸은 성별·나이를 드러내지 않는다
// 물건을 더하려면 해당 목록에 이름표와 그림을 한 줄 적는다. 소매·바지·소품은 팔다리를 따라가므로 춤마다 따로 그리지 않는다
import { MOVES, REST, sample } from './moves.js';
import { CAPS, HAIR, blade, toHsl, tones } from './hair.js';
import { F, HEAD, I, INK, P, WIDE, clamp, flip, hang, mirror, n, round, sides } from './pen.js';

const shade = (hex, by) => `#${[1, 3, 5].map((i) => Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * by))).toString(16).padStart(2, '0')).join('')}`;
const RAD = Math.PI / 180;
// 뼈대. 어깨·엉덩이·발목은 가운데(100)에서 좌우로 떨어진 거리와 높이, 팔 길이, 팔·손(옷이 손을 덮을 때는 paw)과 다리의 굵기
const RIG = { shoulder: [25, 106], arm: 30, limb: [14.5, 15.5], paw: [17, 21], hip: [12, 134], foot: [12.5, 170], leg: 19, thigh: 19, elbow: 17.5, seat: 137, front: -0.1 };
const limb = (d, w, c) => I(d, w + WIDE - 0.6, fabric(c).line) + I(d, w - WIDE + 0.6, fabric(c).dim) + `<g transform="translate(-0.9 -0.7)">${I(d, Math.max(1.6, w - WIDE - 1.4), c)}</g>`;

// 명암. 빛은 왼쪽 위에서 온다. fabric은 천과 물건, flesh는 살의 색 단계다. 흰색은 푸른 그림자를 옅게 넣는다
const white = (c) => toHsl(c)[2] > 0.93;
const fabric = (c) => (white(c) ? { line: '#4b4668', deep: '#a9aacb', dim: '#d6d6ea', base: c, light: '#ffffff', gloss: '#ffffff' } : tones(c));
const SKIN_LINE = '#57312a'; // 얼굴과 팔다리의 테두리
const flesh = (c) => ({ line: SKIN_LINE, dim: `#${[1, 3, 5].map((i, j) => Math.round(parseInt(c.slice(i, i + 2), 16) * 0.72 + [0xe0, 0x8c, 0x70][j] * 0.28).toString(16).padStart(2, '0')).join('')}` });
const seed = (d) => { let sum = 7; for (let i = 0; i < d.length; i++) sum = (sum * 31 + d.charCodeAt(i)) >>> 0; return `c${sum.toString(36)}`; };
const inside = (d, art) => `<clipPath id="${seed(d)}"><path d="${d}"/></clipPath><g clip-path="url(#${seed(d)})">${art}</g>`;
// 한 겹씩 [색 단계나 색, 모양이나 결(blade)...]
const layers = (c, coats) => { const t = fabric(c); return coats.map(([tone, ...list]) => P(list.map((x) => (typeof x === 'string' ? x : blade(x))).join(''), t[tone] ?? tone)).join(''); };
// print는 테두리 없는 무늬, sewn은 겹을 직접 적는 물건, puff는 어떤 모양이든 왼쪽 위를 밝게(l) 오른쪽 아래를 어둡게(s) 칠하는 물건
const print = (d, c, coats = FOLDS) => P(d, c) + inside(d, layers(c, coats));
const sewn = (d, c, coats) => print(d, c, coats) + I(d, 2.8, fabric(c).line);
const puff = (d, c, coats = [], s = 2.6, l = 2) => { const t = fabric(c), rest = (by, tone) => `<path d="M-200-200H400V400H-200z${d}" fill="${tone}" fill-rule="evenodd" transform="translate(${by} ${by})"/>`; return P(d, c) + inside(d, rest(l, t.light) + rest(-s, t.dim) + layers(c, coats)) + I(d, 2.8, t.line); };
const bare = (d, c) => P(d, c) + I(d, 2.8, SKIN_LINE); // 얼굴, 귀, 손
const seam = (d, c, w = 1.8) => I(d, w, fabric(c).deep);

const COLORS = {
  skin: [['#fff3e6', '밝은 피부'], ['#ffeedd', '보통 피부'], ['#f8d6b3', '따뜻한 피부'], ['#dba67c', '구릿빛 피부'], ['#a97555', '짙은 피부']],
  hair: [['#5a4c58', '검정'], ['#7d5648', '진한 갈색'], ['#a9745a', '갈색'], ['#ffb168', '주황'], ['#ffdc7a', '금발'], ['#ee7a68', '빨강'], ['#ffa9c4', '분홍'], ['#b9a0ea', '보라'], ['#86aef0', '파랑'], ['#86cfa6', '초록'], ['#d9d5e2', '은색']],
  cloth: [['#ffffff', '흰색'], ['#5a4c58', '검정'], ['#d0ccd8', '회색'], ['#ff7f78', '빨강'], ['#ffb168', '주황'], ['#ffdc6b', '노랑'], ['#a6d98f', '연두'], ['#9fe0cf', '민트'], ['#9cc4f2', '하늘'], ['#7f9be0', '파랑'], ['#c3a8ee', '보라'], ['#ffc4d2', '분홍'], ['#b98a70', '갈색']],
};
// 머리에 쓰는 것은 모두 머리 기준 자리(얼굴 가운데가 100, 60쯤)에 그린다. k는 달린 것이 늦게 따라오는 정도(sway 좌우, air 위아래)와, 정수리를 덮는 모자를 썼는지(cap)
const dot = (x) => P(round(x, 70, 3.4, 3.8), INK);
const EYES = {
  dot: { name: '점 눈', art: mirror(dot(118)) },
  shine: { name: '반짝이는 눈', art: P(round(82, 70, 5.4, 6.4), INK) + P(round(118, 70, 5.4, 6.4), INK) + P(round(80.5, 67.5, 2), '#fff') + P(round(116.5, 67.5, 2), '#fff') },
  lash: { name: '속눈썹 눈', art: mirror(dot(118) + I('M120 65.500q4 0 6-4', 2.4)) },
  smile: { name: '웃는 눈', art: mirror(I('M112.500 72q5.500-7 11 0', 3)) },
  sleepy: { name: '졸린 눈', art: mirror(I('M112.500 70q5.500 5 11 0', 3)) },
  wink: { name: '윙크', art: dot(82) + I('M112.500 72q5.500-7 11 0', 3) },
  squint: { name: '찡그린 눈', art: mirror(I('M123 65l-9 5 9 5', 3)) },
  tear: { name: '눈물 글썽', art: mirror(dot(118)) + mirror(P('M117 76q6 7 0 9-6-2 0-9z', '#6fbdf2')) },
};
const BLINK = mirror(I('M113 71h10', 3)), SING = P('M94 75h12q0 9-6 9t-6-9z', '#d9584f') + I('M94 75h12q0 9-6 9t-6-9z', 2.2);
const MOUTH = {
  cat: { name: '고양이 입', art: I('M94 75q3 4 6 0 3 4 6 0') },
  open: { name: '활짝', art: SING },
  smile: { name: '미소', art: I('M94 75q6 6 12 0') },
  flat: { name: '무표정', art: I('M95 77h10') },
  pout: { name: '뾰로통', art: I('M95 79q5-5 10 0') },
  tongue: { name: '메롱', art: P('M99 77h7v5a3.500 3.500 0 0 1-7 0z', '#ff8f9c') + I('M94 76h13') },
  oh: { name: '놀란 입', art: F(round(100, 78, 2.6, 3.2), '#d9584f') },
};
const none = { name: '없음' };
const FACE = {
  none: { ...none, art: '' },
  horn: { name: '뿔테 안경', art: `<g fill="#ffffff" fill-opacity=".5" stroke="${INK}" stroke-width="3.200"><rect x="70" y="60" width="24" height="20" rx="5"/><rect x="106" y="60" width="24" height="20" rx="5"/></g>${I('M94 68h12', 3) + I('M75 71l5-7M111 71l5-7', 2, '#ffffff')}` },
  round: { name: '동그란 안경', art: `<g fill="#ffffff" fill-opacity=".5" stroke="#c98f2f" stroke-width="3"><circle cx="82" cy="70" r="12"/><circle cx="118" cy="70" r="12"/></g>${I('M94 68h12', 3, '#c98f2f') + I('M75 71l5-7M111 71l5-7', 2, '#ffffff')}` },
  sun: { name: '선글라스', art: puff('M66 58h68l-3 12q-3 8-13 8t-14-12h-8q-4 12-14 12t-13-8z', '#5a4c70') + I('M74 64l-3 6M112 64l-3 6', 2.6, '#cbbbe6') },
  goggle: { name: '사이버 고글', art: puff('M58 55h84v10q-4 10-17 10-14 0-25-5-11 5-25 5-13 0-17-10z', '#7fe3f0') + I('M70 61l-3 7M79 60l-4 10', 3.2, '#ffffff') },
  freckle: { name: '주근깨', art: mirror(P(round(122, 78, 1.6) + round(128, 80, 1.6) + round(126, 75, 1.6), '#c98560')) },
  band: { name: '반창고', art: `<g transform="rotate(-20 126 80)">${puff('M116 76h20v8h-20z', '#ffdca8')}${P('M123 77.500h6v5h-6z', '#f0b878')}</g>` },
  hoop: { name: '링 귀걸이', art: '', ear: mirror(I(round(143, 84, 7), 4.6, fabric('#ffd44f').line) + I(round(143, 84, 7), 2, '#ffd44f')) }, // ear는 머리카락보다 앞에 온다
  mustache: { name: '콧수염', art: P('M100 73q-7-5-15 3 8 4 15-1 7 5 15 1-8-8-15-3z', INK) },
};
const HOOD = 'M50 62C48 28 73 12 100 12s52 16 50 50c1 30-20 45-50 45S49 92 50 62z', HOLE = 'M64 64c0-22 15-32 36-32s36 10 36 32c1 20-13 32-36 32S63 84 64 64z';
const fringe = (c) => print('M80 34q3 12 9 13 6-1 9-9 4 9 10 9 8-2 12-13-20-7-40 0z', c, [['dim', [82, 36, 92, 32, 108, 32, 119, 36, 5]], ['light', [88, 38, 88, 41, 89, 43, 90, 46, 3], [104, 39, 106, 42, 107, 44, 108, 46, 3]], ['deep', [98, 33, 98, 35, 98, 37, 98, 40, 2]]]);
const earIn = (d) => P(d, '#ffb0c4') + inside(d, P('M100-60H117V40H100z', '#f58fae'));
const bandEar = puff('M108 16C104-10 110-30 118-30s16 18 9 48z', '#ffffff') + earIn('M113 10c-2-16 1-31 5-31s8 13 4 32z');
const hoodEar = (c) => `<g transform="rotate(9 100 60)">${puff('M112 24c-4-32 2-50 9-50s13 20 9 52z', c)}${earIn('M117 18c-2-22 1-35 4-35s6 13 4 35z')}</g>`;
// 챙이나 단이 얼굴과 머리에 드리우는 그림자
const over = (d, x = -1, y = 4.5) => `<clipPath id="over"><path d="M50 40C50 20 150 20 150 40V72H50z"/></clipPath><g clip-path="url(#over)"><g transform="translate(${x} ${y})">${P(d, '#3a1430', 0.3)}</g></g>`;
const BRIM = 'M54 48q46-15 94-2 18 2 22 12-22 4-40-3-38-9-76-7z', BAND = 'M50 38q50-10 100 0v14q-50-10-100 0z', STRAW = 'M34 42q66-26 132 0-66 18-132 0z';
const DOMED = [['dim', 'M122 0C142 12 154 34 148 56L132 50C136 32 130 14 118 4z', [54, 46, 80, 33, 120, 33, 147, 45, 9]], ['light', [58, 40, 60, 18, 80, 8, 104, 8, 15]], ['gloss', [63, 32, 66, 19, 78, 12, 92, 10, 6]]];
const hooded = (c, wet) => sewn(HOOD, c, [['dim', 'M128 14C150 24 156 60 140 86 124 100 90 104 64 90 96 96 124 90 134 70 140 48 136 28 124 16z'], ['light', [54, 70, 46, 44, 62, 20, 94, 16, 11]], ['gloss', [56, 60, 53, 42, 64, 25, 84, 19, wet ? 6 : 3.6]], ['deep', [100, 12, 98, 17, 98, 22, 100, 29, 2.4], [140, 34, 136, 40, 137, 46, 136, 54, 2.4], [60, 86, 64, 84, 66, 82, 70, 78, 2.4]]]);
// 모자: c 고른 색, d 그 색의 그늘, h 머리 색. full이면 머리를 다 덮고, 그림의 @face 자리에 얼굴이 들어간다
const HAT = {
  none,
  cap: { name: '야구 모자', art: (c) => over(BRIM, -2, 5) + sewn('M54 48C52 18 74 6 100 6s48 12 46 42q-46-10-92 0z', c, [...DOMED, ['deep', [100, 6, 82, 14, 74, 28, 73, 44, 2.6], [101, 6, 120, 14, 128, 28, 128, 44, 2.8], [147, 44, 142, 36, 140, 28, 136, 22, 2.4]]])
    + puff(round(100, 27, 9), '#ffffff') + P(heart(100, 27, 0.5), white(c) ? '#ff7f94' : c) + puff(round(100, 5.5, 4, 3), c, [], 1.4, 1) + sewn(BRIM, shade(c, 0.94), [['dim', [80, 47, 112, 48, 140, 54, 170, 59, 7]], ['light', [58, 46, 90, 37, 124, 38, 152, 46, 4.4]], ['gloss', [72, 43, 92, 39, 112, 39, 130, 42, 1.8]], ['deep', [66, 48, 100, 46, 134, 50, 160, 57, 1.8]]]) },
  trucker: { name: '그물 모자', art: (c) => { const net = 'M54 48C52 18 74 6 100 6s48 12 46 42q-46-10-92 0z', front = 'M69 44C65 22 78 7 100 7s35 14 33 37q-32-6-64 0z', dark = fabric(c).deep;
    return over(BRIM, -2, 5) + sewn(net, c, DOMED) + inside(net, I('M50 14L78 42M50 24L72 46M50 34L64 48M80 10L52 38M74 6L50 28M84 16L56 46M150 14L122 42M150 24L128 46M150 34L136 48M120 10L148 38M126 6L150 28M116 16L144 46', 1.5, dark)) + sewn(front, mark(c), [['dim', 'M118 6C132 16 137 30 134 46L124 44C126 28 122 14 112 6z'], ['light', [74, 38, 74, 22, 84, 13, 98, 12, 6]]]) + P('M100 15l3.800 7.600 8.400 1.200-6 6 1.400 8.400-7.600-4-7.600 4 1.400-8.400-6-6 8.400-1.200z', white(c) ? '#ffffff' : c)
      + puff(round(100, 5.5, 4, 3), c, [], 1.4, 1) + sewn(BRIM, shade(c, 0.94), [['dim', [80, 47, 112, 48, 140, 54, 170, 59, 7]], ['light', [58, 46, 90, 37, 124, 38, 152, 46, 4.4]], ['deep', [66, 48, 100, 46, 134, 50, 160, 57, 1.8]]]); } },
  hairband: { name: '헤어밴드', art: (c) => over('M52 34q48-13 96 0v14q-48-13-96 0z') + puff('M52 33q48-13 96 0v15q-48-13-96 0z', c, [['deep', [54, 45, 80, 38, 120, 38, 146, 45, 1.8]]]) + [62, 81, 100, 119, 138].map((x) => { const y = 40.5 - 6 * (1 - ((x - 100) / 48) ** 2); return P(`M${x - 5} ${n(y)}l5-4 5 4-5 4z`, mark(c)) + P(round(x, n(y), 1.4), fabric(c).deep); }).join('') },
  beanie: { name: '비니', art: (c, d) => over(BAND) + sewn('M54 46C52 14 74 3 100 3s48 11 46 43z', c, [...DOMED, ['deep', ...[64, 76, 88, 100, 112, 124, 136].map((x) => [100 + (x - 100) * 0.35, 6, 100 + (x - 100) * 0.85, 14, x, 24, x, 36, 2])]]) + puff(BAND, d, [['deep', ...[58, 68, 78, 88, 98, 108, 118, 128, 138].map((x) => { const y = 38 - 5 * (1 - ((x - 100) / 50) ** 2); return [x, y + 1, x, y + 4, x, y + 8, x, y + 13, 2]; })]]) + puff(round(100, 0, 9), d, [['deep', [96, -4, 98, -2, 99, 0, 98, 3, 2], [104, -3, 103, 0, 104, 2, 102, 5, 2]], ['gloss', [94, -2, 94, -5, 97, -7, 100, -7, 2]]]) },
  bunnyband: { name: '토끼 머리띠', art: (c, d, h, k) => sides(117, 16, k.sway * 0.7, -k.air, bandEar) + I('M57 40Q100-12 143 40', 6.6, '#4b4668') + I('M57 40Q100-12 143 40', 3.6, '#d6d6ea') + I('M57 39Q100-13 142 38', 2.2, '#ffffff') },
  catears: { name: '고양이 귀', art: (c) => { const ear = 'M108 15l27-20 9 36z', side = (inner) => puff(ear, c, [['deep', [126, 1, 130, 6, 134, 10, 136, 18, 2]]]) + P('M118 14l14-10 5 19z', '#ffb0c4') + P(inner, '#f58fae'); return side('M128 9l4-5 5 19-6-3z') + flip(side('M118 14l14-10-2 8-6 5z')); } },
  crown: { name: '왕관', art: () => puff('M72 20V-9l14 13 14-19 14 19 14-13v29q-28-8-56 0z', '#ffd44f', [['dim', 'M70 15q30-9 60 0v8H70z', [100, -14, 105, -4, 110, 6, 113, 12, 5]], ['gloss', [75, -3, 76, 3, 76, 8, 76, 14, 2.6], [98, -9, 94, -2, 91, 4, 90, 9, 2.8]], ['deep', [72, 13, 86, 8, 114, 8, 128, 13, 1.8]]]) + [[100, 3, 4, '#ff5f6b'], [82, 9, 2.8, '#4fb6ea'], [118, 9, 2.8, '#4fb6ea']].map(([x, y, a, c]) => P(round(x, y, a), shade(c, 0.6)) + P(round(x, y, a - 0.8), c) + P(round(x - a * 0.3, y - a * 0.35, a * 0.34), '#ffffff')).join('') },
  ribbon: { name: '큰 리본', art: (c, d) => `<g transform="rotate(16 124 22)">${puff('M124 22c-22-20-28-4-24 10 6 4 16-2 24-10 22-20 28-4 24 10-6 4-16-2-24-10z', c, [['deep', [121, 22, 114, 19, 109, 20, 104, 24, 2.6], [121, 24, 115, 26, 111, 28, 107, 31, 2.2], [127, 22, 134, 19, 139, 20, 144, 24, 2.6], [127, 24, 133, 26, 137, 28, 141, 31, 2.2]], ['gloss', [103, 20, 105, 16, 109, 14, 114, 16, 2.4], [130, 17, 135, 13, 139, 13, 143, 16, 2.4]]])}${puff(round(124, 22, 5.5), d, [], 2, 1.4)}</g>` },
  phones: { name: '헤드폰', art: (c) => I('M57 62C52 0 148 0 143 62', 9.4, fabric(c).line) + I('M57 62C52 0 148 0 143 62', 5, fabric(c).dim) + I('M57 60C53 0 146 0 142 58', 2.8, c) + I('M64 32C70 20 80 14 92 13', 2, fabric(c).gloss) + ['M137 56q0-5 5-5h3q9 0 9 9v10q0 9-9 9h-3q-5 0-5-4z', 'M63 56q0-5-5-5h-3q-9 0-9 9v10q0 9 9 9h3q5 0 5-4z'].map((cup, i) => puff(cup, c, [['deep', i ? [58, 53, 57, 60, 57, 68, 58, 77, 2.2] : [142, 53, 143, 60, 143, 68, 142, 77, 2.2]], ['gloss', i ? [50, 70, 49, 64, 49, 60, 52, 56, 2.4] : [147, 70, 146, 64, 146, 60, 148, 56, 2.4]]])).join('') },
  santa: { name: '산타 모자', art: () => over(BAND) + sewn('M56 44C54 10 82-10 120-6c16 2 26 16 28 28-10-6-14-6-20-6l16 28z', '#ff6a66', [['dim', 'M112-6C132-4 146 8 150 26L126 14 146 48 122 44C124 26 120 8 108-2z', [56, 42, 80, 32, 120, 32, 144, 42, 8]], ['light', [60, 38, 62, 14, 84, -2, 108, -2, 15]], ['gloss', [65, 30, 68, 14, 82, 4, 96, 2, 5.4]], ['deep', [128, 15, 120, 14, 112, 18, 104, 26, 3], [130, 18, 124, 22, 120, 28, 118, 36, 2.6], [120, -4, 128, 2, 132, 6, 136, 13, 2.4]]]) + puff(round(148, 26, 8), '#ffffff', [['deep', [146, 22, 149, 24, 149, 27, 147, 30, 1.8], [152, 26, 151, 29, 150, 31, 147, 33, 1.8]]]) + puff(BAND, '#ffffff', [['deep', ...[62, 76, 90, 104, 118, 132].map((x, i) => [x, 41 - i % 2, x + 3, 39 - i % 2, x + 6, 41 - i % 2, x + 7, 45 - i % 2, 2])]]) },
  straw: { name: '밀짚모자', art: (c) => over(STRAW, 0, 6) + sewn('M66 36C62-4 138-4 134 36z', '#ffdf98', [['dim', 'M116 4C132 12 138 26 136 38H122C124 24 120 12 110 5z'], ['light', [70, 30, 70, 12, 84, 6, 104, 6, 12]], ['gloss', [74, 22, 76, 13, 84, 10, 94, 9, 4]], ['deep', [70, 20, 88, 13, 112, 13, 130, 20, 1.8], [76, 12, 90, 7, 110, 7, 124, 12, 1.8]]]) + puff('M66 28q34-8 68 0v10q-34-8-68 0z', c, [['deep', [70, 34, 90, 29, 110, 29, 130, 34, 1.6]]]) + sewn(STRAW, '#ffdf98', [['dim', 'M100 52Q140 50 166 42L150 34Q130 44 100 44z', [40, 45, 80, 54, 120, 54, 160, 45, 6]], ['light', [40, 41, 60, 34, 80, 32, 104, 32, 5]], ['deep', [44, 42, 74, 36, 126, 36, 156, 42, 1.8], [54, 46, 80, 50, 120, 50, 146, 46, 1.8], ...[56, 72, 88, 104, 120, 136].map((x) => [x, 38, x + 2, 40, x + 3, 43, x + 3, 47, 1.7])]]) },
  flowers: { name: '꽃 화관', art: () => I('M58 42Q100 2 142 42', 6.4, '#3f6b45') + I('M58 41.500Q100 1 142 41', 3.4, '#8cc58a') + [[70, 30], [90, 20], [110, 20], [130, 30]].map(([x, y]) => puff(`M${x - 5} ${y + 3}q0-9 10-8 0 9-10 8z`, '#7fc07c', [], 1.6, 1.2)).join('') + [[62, 38, '#ffb0c4'], [80, 25, '#ffffff'], [100, 20, '#ffdc6b'], [120, 25, '#ffb0c4'], [138, 38, '#ffffff']].map(([x, y, c]) => puff(round(x, y, 7.4), c, [['deep', ...[0, 1, 2, 3, 4].map((i) => { const a = (i * 72 - 54) * RAD, at = (far) => [n(x + Math.cos(a) * far), n(y + Math.sin(a) * far)]; return [...at(3), ...at(4.5), ...at(6), ...at(8), 2]; })]], 2, 1.6) + P(round(x, y, 2.8), '#e88a3c') + P(round(x - 0.4, y - 0.5, 1.8), '#ffc36b')).join('') },
  bunnyhood: { name: '토끼 모자', full: true, art: (c, d, h, k) => sides(126, 28, k.sway * 0.6, -k.air, hoodEar(c)) + hooded(c) + '@face' + bare(HOLE, '@skin') + inside(HOLE, I(HOLE, 7, '#c8705a').replace('/>', ' opacity="0.22"/>')) + fringe(h) },
  rainhood: { name: '우비 모자', full: true, art: (c, d, h) => hooded(c, true) + '@face' + bare(HOLE, '@skin') + inside(HOLE, I(HOLE, 7, '#c8705a').replace('/>', ' opacity="0.22"/>')) + fringe(h) },
};
// 몸통의 그림자와 주름. 몸통 위의 무늬(print)에도 같은 자리에 들어간다
const FOLDS = [['dim', 'M118 94C125 104 127 122 125 146L136 146 134 96z', [68, 142, 80, 138, 106, 146, 134, 139, 7]], ['light', [79, 98, 73, 112, 74, 124, 74, 138, 9]], ['gloss', [79, 101, 75, 110, 74, 118, 74, 128, 3]], ['deep', [72, 112, 77, 114, 81, 118, 84, 124, 2.8], [128, 110, 122, 114, 119, 120, 117, 127, 3], [69, 133, 76, 134, 82, 132, 88, 128, 2.4], [132, 130, 125, 134, 118, 133, 112, 129, 2.6]]];
const LONG_FOLDS = [['dim', 'M118 94C126 106 131 130 129 160L142 160 138 96z', [62, 156, 80, 152, 110, 161, 138, 152, 8]], ['light', [78, 99, 69, 118, 68, 136, 67, 153, 10]], ['gloss', [78, 102, 71, 116, 69, 130, 68, 142, 3]], ['deep', [70, 114, 76, 116, 80, 121, 83, 128, 2.8], [131, 112, 124, 116, 121, 123, 119, 131, 3], [76, 132, 74, 140, 75, 147, 73, 156, 2.6], [124, 134, 126, 142, 124, 149, 126, 156, 2.8]]];
const NECK = 'M85 97.500q15 8 30 0', HEM = 'M70.500 134.500q29.500 8 59 0', trim = (c) => seam(NECK, c, 2) + seam(HEM, c, 1.6);
const knob = (x, y, c, r = 2.2) => P(round(x, y, r), fabric(c).line) + P(round(x - 0.2, y - 0.3, r * 0.72), c); // 단추
// 여기부터는 몸 기준 자리. 윗옷은 몸통 위의 무늬만 그리고, 소매는 sleeve(short·long·wide)를 적으면 팔을 따라 자동으로 그려진다.
// long 엉덩이를 덮는 겉옷, sleeveColor 몸통과 다른 소매 색, body 몸통 색, paws 손까지 덮는 옷, cuff 소매 끝(wrap의 kind, 없으면 hem), arm 소매 무늬, dyed 고른 색을 쓰지 않는 옷의 색, collar 앞으로 모은 팔보다도 위에 오는 목둘레
const TORSO = 'M80 95c-8 5-13 22-12 44q32 8 64 0c1-22-4-39-12-44q-20 7-40 0z', LONG = 'M80 95c-10 7-18 34-18 58q38 9 76 0c0-24-8-51-18-58q-20 7-40 0z';
const TORSO_EDGE = [[80, 95], [74, 103], [70, 118], [68, 139], [100, 143], [132, 139], [130, 118], [126, 103], [120, 95], [100, 98.5]], LONG_EDGE = [[80, 95], [72, 106], [65, 128], [62, 153], [100, 157.5], [138, 153], [135, 128], [128, 106], [120, 95], [100, 98.5]];
const mark = (c) => (c === '#ffffff' ? '#ffb0b8' : '#ffffff'); // 흰옷에서도 보이는 무늬 색
const heart = (x, y, s) => `M${x} ${y + 8 * s}C${x - 16 * s} ${y - 2 * s} ${x - 7 * s} ${y - 11 * s} ${x} ${y - 3 * s}c${7 * s} ${-8 * s} ${16 * s} ${s} 0 ${11 * s}z`;
const spark = ['M84 108l2.500 5.500 5.500 2.500-5.500 2.500-2.500 5.500-2.500-5.500-5.500-2.500 5.500-2.500z', 'M113 119l2.500 5.500 5.500 2.500-5.500 2.500-2.500 5.500-2.500-5.500-5.500-2.500 5.500-2.500z'];
// 소매에 넣는 무늬. at(굵기)는 그 팔을 따라가는 소매 토막이고, ring은 소매를 두르는 띠, side는 소매를 따라 내려가는 줄이다
const path = (points) => points.map(([x, y]) => `${n(x)} ${n(y)}`).join('L');
const ring = (points, i, j) => `M${path([...points.slice(i, j + 1), ...points.slice(21 - j, 22 - i)])}z`;
const side = (points, i = 2) => `M${path(points.slice(i, 11))}M${path(points.slice(11, 22 - i))}`;
const RAINBOW = ['#4fbccb', '#5b8fe6', '#7d6fdc', '#c766bd', '#ff8397', '#ffb98a'];
const INNER = '#c6d2ee'; // 겹쳐 입은 티 안의 셔츠
const wave = (y) => `M58 ${y}${'l5-4 5 4'.repeat(9)}V165H58z`;
const TOP = {
  tee: { name: '반팔 티셔츠', sleeve: 'short', art: (c) => trim(c) },
  stripe: { name: '줄무늬 티셔츠', sleeve: 'short', art: (c) => print('M70 112q30 6 60 0l.800 6q-31 6-61.600 0zM68.500 123.500q31.500 6 63 0l.400 6q-32 6-63.800 0z', mark(c)) + trim(c) },
  heart: { name: '하트 티셔츠', sleeve: 'short', art: (c) => trim(c) + puff(heart(100, 121, 1.1), '#ff6f86', [['gloss', [89, 118, 89, 114, 92, 112, 96, 113, 2.4]]]) },
  hoodie: { name: '후드티', sleeve: 'wide', cuff: 'rib', art: (c) => P('M69.800 132.500q30.200 8 60.400 0l.300 5q-30.500 7.500-61 0z', fabric(c).dim) + seam('M70.500 132.500q29.500 8 59 0', c) + sewn('M86 118q14 4 28 0l6 12q-20 5-40 0z', c, [['dim', 'M78 127q22 6 44 0v8H78z', 'M112 116l10 16h-8z'], ['light', [87, 120, 94, 122, 104, 122, 112, 120, 3]]]),
    collar: (c) => sewn('M80 95q20 14 40 0c5 2 7 6 6 10-8 9-17 12-26 12s-18-3-26-12c-1-4 1-8 6-10z', c, [['deep', 'M82 94q18 17 36 0v5q-18 15-36 0z'], ['dim', 'M118 96l10 6q-10 16-28 17l-2-5q14-3 20-18z'], ['light', [77, 101, 82, 109, 90, 112, 97, 113, 5]], ['gloss', [77, 102, 81, 107, 86, 110, 91, 111, 2]]]) + I('M93 111l-1 11M107 111l1 9', 2.2, white(c) ? '#c9c4d4' : '#fffaf0') },
  school: { name: '교복 재킷', sleeve: 'long', art: (c) => print('M87 97l13 20 13-20q-13 4-26 0z', '#ffffff', [['dim', 'M104 98l9-2-12 21z']]) + seam('M100 118v23', c, 2) + puff('M86 96l-7 7 5 3-2 4 18 9z', c, [], 2, 1.4) + puff('M114 96l7 7-5 3 2 4-18 9z', c, [], 2, 1.4) + puff('M100 106l-8-5v10zM100 106l8-5v10z', '#ff6a66', [], 1.8, 1.2) + P(round(100, 106, 2.2), '#c8393f') + [126, 134].map((y) => knob(103.500, y, '#ffd86b')).join('') + seam('M112 125h9', c, 2) + seam(HEM, c, 1.6) },
  vest: { name: '니트 조끼', sleeve: 'long', sleeveColor: '#ffffff', art: (c) => print('M87 97l13 14 13-14q-13 4-26 0z', mark(c), [['dim', 'M103 98l10-2-12 16z']]) + I('M86 98l14 15 14-15', 2.4, fabric(c).deep) + P('M69.800 133q30.200 8 60.400 0l.300 5q-30.500 7.500-61 0z', fabric(c).dim) + seam('M70 133q30 8 60 0', c) + I('M71 125l7-6 7 6 7-6 8 6 8-6 7 6 7-6 7 6', 4.6, fabric(c).deep) + I('M71 124l7-6 7 6 7-6 8 6 8-6 7 6 7-6 7 6', 3, mark(c)) },
  leather: { name: '가죽 재킷', sleeve: 'long', art: (c) => print('M88 97q12 4 24 0l-3 45h-18z', '#ffffff', [['dim', 'M90 96h7l-2 46h-6z', [90, 128, 98, 131, 104, 130, 110, 126, 3]]]) + I('M88 98l3 42M112 98l-3 42', 3, fabric(c).line) + I('M88.500 104l2.500 34M111.500 104l-2.500 34', 1.4, '#e8e4f0') + print('M70 118l12-10-3 8-10 10zM116 128l12-9 1 5-11 8z', fabric(c).gloss, []) + puff('M87 96l-9 9 11 9z', c, [], 2, 1.6) + puff('M113 96l9 9-11 9z', c, [], 2, 1.6) + seam('M73 130l9-3M118 127l9 3', c, 2.2) + seam('M70 136q9 3 19 3.500M111 139.500q10-.500 19-3.500', c) },
  jersey: { name: '농구 유니폼', art: (c) => { const digits = 'M92 114h8l-5 14M106 114h-1v14', rim = 'M86 97q14 12 28 0'; return seam(HEM, c, 1.6) + I(rim, 5.4, fabric(c).deep) + I(rim, 3.2, mark(c)) + I('M78 98q-3 6-6 14M122 98q3 6 6 14', 2.4, mark(c)) + I(digits, 6, fabric(c).line) + I(digits, 3.2, mark(c)); } },
  overall: { name: '멜빵 바지', sleeve: 'short', sleeveColor: '#fff0c4', body: '#fff0c4', art: (c) => seam(NECK, '#fff0c4', 2) + limb('M85 98l2 20', 7, c) + limb('M115 98l-2 20', 7, c) + puff('M82 118h36l13 2v19q-31 8-62 0v-19z', c, [['deep', [70, 134, 78, 134, 84, 132, 90, 129, 2.2], [130, 132, 122, 135, 116, 133, 111, 130, 2.4]]]) + puff('M91 123h18v7q-9 5-18 0z', c, [], 1.8, 1.4) + knob(87, 120, '#ffdc6b', 2.6) + knob(113, 120, '#ffdc6b', 2.6) },
  check: { name: '체크 남방', sleeve: 'long', art: (c, d) => I('M84 98l-3 42M116 98l3 42M70 113q30 6 60 0M69 128q31 6 62 0', 4.6, fabric(c).dim) + I('M84 98l-3 42M116 98l3 42M70 113q30 6 60 0M69 128q31 6 62 0', 1.7, fabric(c).deep) + I('M92 99l-1 43M108 99l1 43M69 120.500q31 6 62 0', 1.4, white(c) ? '#ffb0b8' : fabric(c).light) + I('M100 100v43', 2.2, fabric(c).line) + [112, 121, 130].map((y) => knob(103.500, y, '#ffffff', 1.9)).join('') + puff('M86 95l14 7-9 8-9-9z', c, [], 1.8, 1.4) + puff('M114 95l-14 7 9 8 9-9z', c, [], 1.8, 1.4) },
  stage: { name: '반짝이 무대옷', sleeve: 'long', art: (c) => { const gold = '#ffd44f', shine = white(c) ? gold : '#fffbe0'; return [[78, 104], [92, 103], [115, 108], [100, 116], [76, 124], [94, 124], [110, 131], [124, 116], [82, 133], [98, 137], [122, 132]].map(([x, y], i) => P(round(x, y, 1.5), i % 2 ? fabric(c).gloss : fabric(c).deep)).join('') + spark.map((d) => I(d, 2.4, fabric(c).deep) + P(d, shine)).join('') + P(round(106, 107, 2) + round(92, 131, 2), shine) + I(NECK, 4.4, fabric(gold).line) + I(NECK, 2.2, gold) + I('M70 136.500q30 8 60 0', 4.4, fabric(gold).line) + I('M70 136.500q30 8 60 0', 2.2, gold); } },
  rainbow: { name: '무지개 니트', dyed: RAINBOW[1], sleeve: 'wide', cuff: 'rib', long: true, art: () => inside(LONG, print('M50 90h100v75H50z', RAINBOW[0], LONG_FOLDS) + RAINBOW.slice(1).map((c, i) => print(wave(110 + i * 10), c, LONG_FOLDS)).join('')) + I(LONG, 2.8, fabric(RAINBOW[2]).line) + puff('M83 94q17 10 34 0l3 6q-20 12-40 0z', RAINBOW[0], [], 2, 1.4),
    arm: (at) => RAINBOW.slice(2).map((c, i) => P(ring(at(17, 19.4), 3 + i * 2, Math.min(10, 5 + i * 2)), c)).join('') },
  zipup: { name: '트랙 저지', sleeve: 'long', cuff: 'rib', art: (c) => P('M69.800 133q30.200 8 60.400 0l.300 5q-30.500 7.500-61 0z', fabric(c).dim) + seam('M70 133q30 8 60 0', c) + print('M89 97l11 14 11-14q-11 4-22 0z', white(c) ? '#ffb0b8' : '#ffffff', []) + I('M100 111v31', 3.4, fabric(c).line) + I('M100 112v29', 1.4, '#e8e4f0') + seam('M75 128l9-3M125 128l-9-3', c, 2.2) + puff('M85 93l15 18-6 5-14-15z', c, [], 1.8, 1.4) + puff('M115 93l-15 18 6 5 14-15z', c, [], 1.8, 1.4),
    arm: (at, c) => I(side(at(6.4)), 2.2, mark(c)) },
  layer: { name: '겹쳐 입은 티', sleeve: 'long', sleeveColor: INNER, art: (c) => seam(HEM, c, 1.6) + print('M87 96l13 15 13-15q-13 4-26 0z', INNER, []) + I('M86 97l14 16 14-16', 2.2, fabric(c).line) + puff('M86 93l14 8-8 8-9-10z', INNER, [], 1.6, 1.2) + puff('M114 93l-14 8 8 8 9-10z', INNER, [], 1.6, 1.2) + P('M100 115l2.600 6 6.500.500-5 4.300 1.600 6.300-5.700-3.400-5.700 3.400 1.600-6.300-5-4.300 6.500-.500z', mark(c)),
    arm: (at, c, hide) => wrap(at(19.6, 21, 0.34), c, hide, 'hem') },
  duffle: { name: '떡볶이 코트', sleeve: 'long', long: true, art: (c) => I('M100 99v57', 2.4, fabric(c).line) + seam('M65 147q35 10 70 0', c) + ['M71 134l14 2-1 9-14-2z', 'M129 134l-14 2 1 9 14-2z'].map((d) => puff(d, c, [], 1.8, 1.4)).join('') + puff('M82 95q18 12 36 0l5 7q-23 18-46 0z', c, [], 2.2, 1.6) + [115, 126, 137].map((y) => I(`M91 ${y}h18`, 4.4, '#7d5b34') + I(`M91 ${y - 0.3}h18`, 2.2, '#fff0c4') + knob(91, y, '#b98a5a', 2.8) + knob(109, y, '#b98a5a', 2.8)).join('') },
  rain: { name: '우비', sleeve: 'wide', long: true, art: (c) => print('M74 112l5-7 1 22-8 14zM108 104l6 2 2 20-5 6z', fabric(c).light, []) + print('M76 114l2-3v12l-3 7z', fabric(c).gloss, []) + I('M100 99v57', 2.4, fabric(c).deep) + seam('M64 148q36 10 72 0', c) + [112, 126, 140].map((y) => knob(105, y, '#ffffff', 2.4)).join('') + puff('M70 132l15 2v5l-15-2z', c, [], 1.6, 1.2) + puff('M130 132l-13 2v5l13-2z', c, [], 1.6, 1.2) + puff('M84 95q16 9 32 0l3 6q-19 13-38 0z', c, [], 2, 1.4) },
  bunnypj: { name: '토끼 잠옷', sleeve: 'wide', paws: true, art: (c) => print(round(100, 121, 18, 17), '#fff7f4', [['#ecd3d6', 'M112 104c10 10 8 28-6 34l16 2V104z', [84, 132, 92, 138, 106, 139, 116, 131, 5]], ['#d9b3ba', [94, 112, 97, 114, 98, 116, 97, 119, 1.8], [106, 122, 104, 125, 102, 126, 99, 126, 1.8], [90, 124, 93, 126, 94, 128, 94, 131, 1.8]]]) + seam(NECK, c, 2) },
  dress: { name: '무대 원피스', sleeve: 'short', art: (c) => puff('M86 96q14 9 28 0l4 9q-4 4-7 1-3 5-7 2-4 4-8 0-4 3-7-2-3 3-7-1z', '#ffffff', [], 1.8, 1.2) + I('M70 134.500q30 8 60 0', 5.4, fabric(c).deep) + I('M70 134q30 8 60 0', 3.4, mark(c)) + puff('M100 118l-10-6-1 13zM100 118l10-6 1 13z', '#ff7fa2', [], 1.8, 1.4) + puff(round(100, 118, 3), '#ff7fa2', [], 1, 0.8) + seam('M97 122l-3 9M103 122l3 9', '#ff7fa2', 2.2) },
};
// 팔다리는 굽은 토막 하나로 그린다. a에서 b까지 굵기가 w0에서 w1로 바뀌고 bend만큼 휜다. 양 끝은 둥글고, to가 1보다 작으면 거기서 반듯하게 자른다(소매 끝, 바짓단).
// knee를 주면 그 점 가까이에서 꺾인다. 돌려주는 것은 둘레 점 [x, y, 뿌리에서 얼마나 왔는지]
function tube(a, b, w0, w1, bend = 0, to = 1, knee = null) {
  const [x0, y0] = a, [x1, y1] = b, cx = (x0 + x1) / 2 - (y1 - y0) * bend, cy = (y0 + y1) / 2 + (x1 - x0) * bend, left = [], right = [];
  const spot = (t) => { const u = 1 - t, k = 4.4 * u * t, sum = u * u + k + t * t; return [(u * u * x0 + k * knee[0] + t * t * x1) / sum, (u * u * y0 + k * knee[1] + t * t * y1) / sum]; };
  const at = knee ? (t) => { const [x, y] = spot(t), p = spot(Math.max(0, t - 0.02)), q = spot(Math.min(1, t + 0.02)), tx = q[0] - p[0], ty = q[1] - p[1], len = Math.hypot(tx, ty) || 1; return [x, y, tx / len, ty / len, (w0 + (w1 - w0) * t) / 2]; }
    : (t) => { const u = 1 - t, tx = u * (cx - x0) + t * (x1 - cx), ty = u * (cy - y0) + t * (y1 - cy), len = Math.hypot(tx, ty) || 1; return [u * u * x0 + 2 * u * t * cx + t * t * x1, u * u * y0 + 2 * u * t * cy + t * t * y1, tx / len, ty / len, (w0 + (w1 - w0) * t) / 2]; };
  for (let i = 0; i <= 10; i++) { const t = to * i / 10, [x, y, tx, ty, w] = at(t); left.push([x - ty * w, y + tx * w, t]); right.unshift([x + ty * w, y - tx * w, t]); }
  const cap = ([x, y, tx, ty, w], t, way) => Array.from({ length: 5 }, (_, i) => { const p = (i + 1) * Math.PI / 6; return [x + way * (-ty * Math.cos(p) + tx * Math.sin(p)) * w, y + way * (tx * Math.cos(p) + ty * Math.sin(p)) * w, t]; });
  return [...left, ...(to < 1 ? [] : cap(at(1), 1, 1)), ...right, ...cap(at(0), 0, -1)];
}
// 둘레를 칠하고 선을 두른다. hide가 참인 점에는 선을 긋지 않는다(소매가 몸통과 한 덩어리로 이어지는 어깨)
// kind를 적으면 명암을 넣는다: skin 살, cloth 천, hem 끝단이 있는 천, rib 골이 진 끝단. 앞 11점과 뒤 11점이 토막의 양옆이다
function wrap(points, fill, hide, kind) {
  const t = kind && (kind === 'skin' ? flesh(fill) : fabric(fill)); let paint = '';
  if (t && points.length >= 27) {
    const end = points.length - 27, L = points.slice(0, 11), R = points.slice(11 + end, 22 + end).reverse(), low = (side) => side.reduce((sum, [x, y]) => sum + x * 0.6 + y, 0), [A, B] = low(L) > low(R) ? [L, R] : [R, L];
    const mix = (i, by) => [n(A[i][0] + (B[i][0] - A[i][0]) * by), n(A[i][1] + (B[i][1] - A[i][1]) * by)], all = [...Array(11).keys()], band = (from, to) => `M${[...all.map((i) => mix(i, from(i)).join(' ')), ...[...all].reverse().map((i) => mix(i, to(i)).join(' '))].join('L')}z`;
    const fold = (i, by, w) => blade([...mix(i, 0.02), ...mix(i, by * 0.4), ...mix(i - 1, by * 0.7), ...mix(i - 1, by), w]);
    paint = P(band(() => 0, (i) => 0.3 + 0.12 * Math.sin(i * 0.9)), t.dim);
    if (kind !== 'skin') paint += P(band((i) => 0.88 - 0.16 * Math.sin(i / 10 * Math.PI), () => 0.88), t.light) + P(fold(5, 0.62, 2.6) + fold(7, 0.45, 2.2), t.deep);
    if (kind === 'rib') paint += P(`M${[mix(8, 0), mix(8, 1), mix(10, 1), mix(10, 0)].map((q) => q.join(' ')).join('L')}z`, t.dim);
    if (kind === 'rib' || kind === 'hem') paint += I(`M${mix(8, 0.06).join(' ')}L${mix(8, 0.94).join(' ')}`, 1.8, t.deep);
  }
  const d = points.map(([x, y]) => `${n(x)} ${n(y)}`), shown = points.map((p) => !hide || !hide(p)), first = shown.findIndex((on, i) => on && !shown.at(i - 1));
  let line = '';
  if (first < 0) line = shown[0] ? `M${d.join('L')}z` : '';
  else for (let i = 0; i < d.length; i++) { const at = (first + i) % d.length; if (shown[at]) line += (i && shown.at(at - 1) ? 'L' : 'M') + d[at]; }
  return `<path d="M${d.join('L')}z" fill="${fill}"/>${paint}${line && `<path d="${line}" fill="none" stroke="${t ? t.line : INK}" stroke-width="${t ? 2.8 : WIDE}"/>`}`;
}
const within = (edge, [x, y]) => { let inside = false; for (let i = 0, j = edge.length - 1; i < edge.length; j = i++) { const [xi, yi] = edge[i], [xj, yj] = edge[j]; if (yi > y !== yj > y && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside; } return inside; };
// 소매: [팔의 어디까지, 어깨 쪽 굵기, 끝 굵기]
const SLEEVE = { short: [0.42, 18, 18.5], long: [0.64, 18, 18], wide: [0.64, 19.5, 22] };
// 아래옷: leg는 다리 하나에 입히는 옷(g.cut은 그 다리를 따라가는 토막), skirt는 몸통에 달린 치마. over면 신발 위로 덮고, slim은 옷 속 다리의 굵기다
const skirt = 'M74 126h52c4 10 9 18 12 24q-38 11-76 0c3-6 8-14 12-24z';
const PLEATS = [['dim', 'M118 124C124 134 132 144 140 150L120 162 114 124z', [62, 151, 84, 146, 116, 148, 138, 151, 7]], ['light', [80, 126, 76, 136, 71, 144, 67, 151, 7], [98, 128, 95, 137, 93, 146, 91, 155, 5]], ['gloss', [79, 128, 76, 135, 73, 141, 70, 147, 2.4]], ['deep', [86, 126, 84, 136, 80, 146, 77, 156, 3], [104, 126, 104, 136, 105, 146, 105, 158, 3], [118, 126, 121, 136, 125, 145, 129, 154, 3]]];
const BOTTOM = {
  pants: { name: '긴바지', leg: (c, d, g) => wrap(g.cut(19.4, 19.4), c, g.hide, 'hem') },
  shorts: { name: '반바지', leg: (c, d, g) => wrap(g.cut(21, 22, g.hide ? 0.46 : 0.56), c, g.hide, 'hem') },
  wide: { name: '통바지', over: true, leg: (c, d, g) => wrap(g.cut(22, 28, 0.999), c, g.hide, 'cloth') + I(`M${g.cut(22, 28, 0.86).filter(([, , t]) => t > 0.85).map(([x, y]) => `${n(x)} ${n(y)}`).join('L')}`, 2.2, fabric(c).deep) },
  track: { name: '체육복', leg: (c, d, g) => wrap(g.cut(19.4, 19.4), c, g.hide, 'rib') + I(`M${g.cut(0, 0).slice(2, 11).map(([x, y]) => `${n(x + g.f * 4)} ${n(y)}`).join('L')}`, 3, mark(c)) },
  cargo: { name: '카고바지', over: true, leg: (c, d, g) => { const mid = g.cut(0, 0), [a, b, z] = [mid[3], mid[5], mid[7]], out = (q, by) => `${n(q[0] + g.f * by)} ${n(q[1])}`;
    return wrap(g.cut(22, 25, 0.96), c, g.hide, 'hem') + puff(`M${out(a, 1)}L${out(a, 13.5)}L${out(z, 13.5)}L${out(z, 1)}z`, c, [], 1.8, 1.4) + I(`M${out(b, 2)}L${out(b, 12.5)}`, 2, fabric(c).line) + knob(+n(b[0] + g.f * 7), +n(b[1] + 0.4), mark(c), 1.8); } },
  skinny: { name: '컬러 스키니진', slim: [15, 12], leg: (c, d, g) => wrap(g.cut(18, 14.5), c, g.hide, 'hem') },
  skirt: { name: '치마', skirt: (c) => sewn(skirt, c, PLEATS) + seam('M66 147q34 9 68 0', c, 1.6) },
  pleats: { name: '주름치마', skirt: (c) => sewn(skirt, c, [...PLEATS, ['dim', 'M85 126l-7 29 8 1 5-30zM100 126v32h8l-2-32zM115 126l8 30 7-3-9-27z']]) + I('M85 130l-6 24M100 131v26M115 130l6 24', 2.2, fabric(c).line) + I('M66 148q34 9 68 0', 2, mark(c)) },
  tiered: { name: '캉캉치마', skirt: (c) => [['M66 143h68c4 7 8 13 11 19q-6 4-11 1-6 5-12 2-6 4-11 1-6 4-11 1-6 3-11-1-6 3-12-2-6 3-11-1-6 2-11-2c3-6 7-11 11-18z', 146, 163, 33, 43], ['M70 134h60c4 5 7 9 9 13q-39 11-78 0c2-4 5-8 9-13z', 137, 148, 29, 37], ['M75 124h50c3 4 6 8 8 12q-33 9-66 0c2-4 5-8 8-12z', 126, 138, 24, 31]].map(([d, y, end, a, b]) => sewn(d, c, [['dim', [100 + a * 0.7, y, 100 + a, y + 5, 100 + b, end - 3, 100 + b, end + 2, 10]], ['light', [100 - a, y, 100 - a - 2, y + 5, 100 - b + 3, end - 4, 100 - b + 4, end + 1, 7]], ['deep', ...[-0.75, -0.4, -0.05, 0.3, 0.65].map((x) => [100 + a * x, y - 2, 100 + a * x, y + 2, 100 + b * x, y + 6, 100 + b * x, end - 3, 2.2])]])).join('') },
  gown: { name: '드레스 치마', skirt: (c) => sewn('M76 126h48c4 16 12 30 20 40q-44 13-88 0c8-10 16-24 20-40z', c, [['dim', 'M116 124C124 142 132 156 146 166L118 176 110 124z', [58, 164, 84, 160, 116, 162, 142, 164, 7]], ['light', [82, 126, 78, 142, 70, 154, 61, 166, 10], [100, 128, 97, 142, 94, 154, 92, 168, 6]], ['gloss', [81, 130, 77, 142, 72, 150, 66, 158, 3]], ['deep', [88, 126, 86, 142, 80, 156, 75, 170, 3.2], [105, 126, 106, 142, 108, 156, 109, 172, 3.2], [118, 126, 123, 142, 130, 154, 136, 166, 3.2]]]) + I('M62 160q38 11 76 0', 5.6, fabric(c).deep) + I('M62 159.500q38 11 76 0', 3.4, '#ffffff') },
};
// 신발은 화면 오른발을 발목(112.5, 170)에 맞춰 그린다. 왼발은 뒤집어 쓴다
const SOLE = 'M103 179c-1-11 4-15 11-15 9 0 16 7 16 13 0 4-3 5-7 5h-16c-3 0-4-1-4-3z';
const SHOES = {
  sneakers: { name: '운동화', art: (c) => { const pale = white(c); return sewn(SOLE, c, [['dim', [131, 172, 126, 176, 114, 177, 103, 175, 7]], ['light', [106, 172, 108, 166, 116, 164, 122, 168, 5]], [pale ? '#c3dcf6' : '#ffffff', 'M121 163q10 6 10 14h-9q2-7-3-12z'], ['deep', [119, 165, 122, 168, 122.5, 172, 122, 176, 2]], [pale ? '#b9bbd6' : '#dcdcec', 'M101 176h31v6h-31z'], [pale ? '#ecebf6' : '#ffffff', 'M101 176h27v2.600h-27z']]) + I('M110.500 167.500l5 2M109.500 171l5.500 1.500', 2, pale ? '#7f9bd0' : '#ffffff') + I('M103.500 175.600h25', 1.6, fabric(c).line); } },
  loafers: { name: '구두', art: (c) => sewn(SOLE, c, [['dim', [131, 170, 126, 175, 114, 176, 103, 174, 7]], ['light', [106, 172, 108, 166, 116, 164, 124, 168, 5]], ['gloss', [118, 167, 122, 167, 125, 169, 127, 172, 3]], ['line', 'M101 177.600h31v5h-31z']]) + I('M108 170q6-3 9 1', 2.2, fabric(c).deep) + P(round(113, 169.5, 1.5), '#ffd86b') },
  boots: { name: '부츠', art: (c, d) => sewn('M102 156h21v10c6 2 9 7 9 11 0 4-3 5-7 5h-19c-3 0-4-1-4-3z', c, [['dim', 'M118 154h8v13q-6 3-10 8z', [131, 172, 126, 177, 114, 178, 103, 176, 6]], ['light', [105, 158, 104, 163, 104, 168, 105, 174, 4]], ['gloss', [122, 169, 125, 169, 127, 171, 128, 174, 2.4]], ['line', 'M101 178.600h33v5h-33z']]) + puff('M100.500 155h24v5.500h-24z', d, [], 1.6, 1.2) + seam('M108 168q6-2 9 1', c, 2.2) },
  fur: { name: '어그 부츠', art: (c) => sewn('M100.500 156h24v10.500c6 2 9 6 9 11 0 3-3 4.500-7 4.500h-20c-4 0-6-1-6-4.500z', c, [['dim', 'M118 154h9v12q-6 3-9 9z', [132, 171, 127, 176, 114, 177, 102, 175, 6]], ['light', [104, 159, 103, 164, 103, 169, 104, 174, 5]], ['#fff0d8', 'M98 178.200h38v5H98z'], ['#d9b98c', 'M98 180.600h38v3H98z']]) + seam('M108 162q-1 8 1 12 6 3 12 0', c, 1.8) + puff('M99 154q2-4 5-2 3-3 6 0 3-3 6 0 3-3 6 0 4-1 4 3 1 4-3 5-3 3-6 0-3 3-6 0-3 3-6 0-4 2-6-1-2-3 0-5z', '#fff6e6', [], 1.6, 1.2) },
  wheels: { name: '바퀴 운동화', art: (c) => `<g transform="translate(0 -5)">${sewn(SOLE, c, [['dim', [131, 170, 126, 174, 114, 175, 103, 173, 7]], ['light', [106, 172, 108, 166, 116, 164, 122, 168, 5]], ['#4b4668', [104, 173, 109, 167, 116, 168, 123, 173, 4]], ['#ffffff', 'M101 174.500h31v8h-31z'], ['#ff6a66', 'M101 176.600h31v2.200h-31z']]) + I('M111 166.500l5 2', 2, mark(c))}</g>` + P(round(107, 178.5, 5.6), INK) + P(round(107, 178.5, 3.6), '#ffd44f') + P(round(107, 178.5, 1.4), INK) },
  slippers: { name: '슬리퍼', art: (c, d, skin) => puff(SOLE, c, [['gloss', [118, 168, 122, 168, 125, 170, 127, 173, 2.4]], ['dim', 'M101 177h31v6h-31z']]) + P('M106 168q4-3 8-2l-2 6h-6.500z', skin) + I('M114 166l-2 6.500', 2, fabric(c).line) },
  bunny: { name: '토끼 실내화', art: () => puff('M110 166c-3-12 0-18 3-18s5 8 3 18zM118 166c1-12 5-17 8-15s2 9-3 17z', '#ffffff', [['#ffb0c4', [112.5, 163, 111.5, 158, 112, 155, 113.5, 151, 2.6], [120, 164, 121, 159, 123, 156, 125, 153, 2.6]]], 1.6, 1) + puff(SOLE, '#ffffff', [['deep', [104, 178, 112, 180, 120, 180, 128, 178, 1.6]]]) + P(round(120, 173, 1.6), INK) + P(round(126, 175, 1.8), '#ff9db8') + P(round(116, 175.5, 1.6, 1), '#ffb0c4') },
};
// 손에 드는 것은 화면 오른손(138, 132)에 맞춰 그린다. 팔을 따라 움직인다. strap이면 손이 아니라 몸에 메고, free면 손 자리(k.hand)를 받아 직접 그린다
const HAND = {
  none,
  mic: { name: '마이크', art: () => limb('M138 136v-10', 7, '#7a7288') + puff(round(138, 116, 8), '#d9d5e6', [['deep', [132, 113, 135, 116, 139, 117, 144, 115, 1.8], [131, 118, 135, 121, 140, 121, 145, 119, 1.8], [136, 109, 135, 113, 136, 118, 138, 123, 1.8]], ['gloss', [133, 114, 133, 111, 136, 110, 138, 110, 2.2]]]) },
  stick: { name: '응원봉', art: (c) => limb('M138 138v-14', 6, '#ffffff') + P(round(138, 106, 20), c, 0.3) + puff(round(138, 108, 12), c, [['gloss', [129, 108, 129, 102, 133, 99, 138, 99, 4]]]) + P(heart(138, 108, 0.8), '#ffffff') },
  balloon: { name: '풍선', free: true, art: (c, k) => { const [x, y] = k.hand, to = 166 - k.sway * 0.3, top = y - 62; return I(`M${n(x)} ${n(y)}Q${n(x + 6)} ${n(y - 26)} ${n(to)} ${n(top + 13)}`, 2) + puff(`M${n(to)} ${n(top + 14)}c-14-6-16-29 0-31 16 2 14 25 0 31z`, c) + P(round(n(to - 5), n(top - 7), 2.4, 4), '#ffffff', 0.8); } },
  bouquet: { name: '꽃다발', art: () => puff('M126 116h26l-13 28z', '#fff0c4', [['deep', [133, 118, 135, 126, 137, 132, 139, 141, 2], [145, 118, 143, 126, 141, 132, 140, 140, 2]]]) + I('M135 131h8', 3, '#ff8fae') + [[130, 112, '#ffb0c4'], [148, 112, '#ff7f78'], [139, 105, '#ffffff']].map(([x, y, c]) => puff(round(x, y, 7), c, [['deep', [x + 3, y - 3, x, y - 5, x - 4, y - 2, x - 3, y + 2, 2], [x - 3, y + 2, x, y + 5, x + 4, y + 2, x + 1, y - 1, 2]]])).join('') },
  guitar: { name: '기타', strap: true, art: () => `<g transform="rotate(-24 100 128)">${limb('M112 122L172 122', 6, '#a9745a')}${puff('M168 115h13v14h-13z', '#7d5648')}${puff('M78 112c10-8 18 0 26-2 12-2 18 6 18 13s-6 15-18 13c-8-2-16 6-26-2-9-7-9-15 0-22z', '#ff7f78')}${P(round(103, 123, 5), INK)}${I('M86 117v12', 3.4, '#ffffff') + I('M88 121h78M88 124h78', 0.9, '#fff6e0')}</g>` },
  coffee: { name: '커피', art: () => puff('M129 116h18l-3 22h-12z', '#ffffff', [['deep', [142, 118, 142, 124, 141, 130, 140, 137, 1.8]]]) + puff('M127 110h22v7h-22z', '#b98a70') + P('M132 122h12l-1 8h-10z', '#a6d98f') },
  phone: { name: '폴더폰', art: (c, k) => `<g transform="translate(138 137) scale(0.8) translate(-138 -132)">` + hang(147, 113, -k.sway * 1.5, I('M147 113q7 2 6 10', 1.8, fabric('#ff7f94').line) + puff(heart(153, 128, 0.55), '#ff7f94', [], 1.2, 1)) + `<g transform="rotate(8 138 130)">${puff('M130 111h17v21q0 4-4 4h-9q-4 0-4-4z', c, [], 2, 1.4) + [116, 120.5, 125].map((y) => [134, 138.5, 143].map((x) => P(round(x, y, 1.3), fabric(c).deep)).join('')).join('') + puff('M130 92q0-4 4-4h9q4 0 4 4v18h-17z', c, [], 2, 1.4) + P('M133 92h11v13h-11z', INK) + P('M134.200 93.200h8.600v10.600h-8.600z', '#9fe0f0') + P('M134.200 100l4-4 4.600 5v2.800h-8.600z', '#6fbdf2') + I('M130 110.500h17', 2, fabric(c).line)}</g></g>` },
  mp3: { name: '목걸이 MP3', strap: true, art: (c) => I('M85 97q3 14 15 19 12-5 15-19', 2, INK) + puff('M91 115h18q4 0 4 4v10q0 4-4 4h-18q-4 0-4-4v-10q0-4 4-4z', c, [], 2, 1.6) + P('M90 118h12v9H90z', INK) + P('M91.200 119.200h9.600v6.600h-9.600z', '#a6e6c4') + I('M93 124v-2M96 124v-4M99 124v-3', 1.5, '#3f7d5c') + P(round(107.500, 122.500, 3), fabric(c).deep) + P(round(107.500, 122.500, 1.3), '#ffffff') + I('M91 130h10', 1.6, fabric(c).deep) },
  cdp: { name: 'CD 플레이어', art: () => I('M144 112C156 104 150 92 142 84', 2.2) + puff(round(142, 120, 13), '#a9c8ee') + puff(round(142, 119, 7), '#e9f1fb', [['#ffd3ea', [142, 119, 145, 116, 147, 114, 149, 112, 4]], ['#c9f0e4', [142, 119, 139, 122, 137, 124, 135, 126, 4]]]) + P(round(142, 119, 2.2), INK) },
  heart: { name: '하트', art: () => puff(heart(140, 118, 1.5), '#ff7f94') + P(blade([126, 116, 125, 110, 129, 107, 134, 108, 3.4]), '#ffffff') },
  trophy: { name: '트로피', art: () => I('M126 104q-10 2-4 10l6 4M150 104q10 2 4 10l-6 4', 4.4, '#6b3f12') + I('M126 104q-10 2-4 10l6 4M150 104q10 2 4 10l-6 4', 1.8, '#ffd44f') + puff('M124 98h28l-4 18-7 6 1 8h6v7h-20v-7h6l1-8-7-6z', '#ffd44f') + P('M130 102h4v10h-4z', '#fff6c8') },
};
// 등에 다는 것. front는 몸통 앞으로 오는 끈
const BACK = {
  none,
  angel: { name: '천사 날개', art: (c, d, k) => sides(116, 112, 0, -k.air * 2, puff('M116 112c16-26 40-32 56-22-2 6-4 8-8 10 4 2 4 8-4 10 2 6-4 10-12 9-2 6-20 8-32 5z', '#ffffff', [['deep', [164, 100, 152, 98, 140, 102, 130, 109, 2.4], [160, 110, 150, 107, 140, 109, 130, 113, 2.2], [148, 119, 142, 116, 136, 116, 128, 117, 2.2]]])) },
  devil: { name: '악마 날개', art: (c, d, k) => sides(116, 112, 0, -k.air * 2, puff('M116 112c10-22 32-34 56-32-6 8-4 16 0 24-10-4-14 0-16 8-8-6-14-2-16 6-6-4-14-2-24 0z', '#7a6590', [['deep', [118, 111, 134, 92, 150, 84, 170, 81, 2.8], [120, 111, 138, 98, 152, 96, 170, 103, 2.4], [122, 111, 134, 104, 144, 104, 154, 110, 2.2]], ['gloss', [122, 103, 132, 92, 144, 86, 156, 83, 2.6]]])) },
  bag: { name: '책가방', art: (c, d) => puff('M58 96q42-10 84 0 9 6 9 18v34q-51 12-102 0v-34q0-12 9-18z', c, [['gloss', [56, 122, 54, 112, 58, 104, 66, 100, 3]], ['deep', [60, 100, 84, 94, 116, 94, 140, 100, 2]]], 4, 3) + puff('M49 128q51 10 102 0v20q-51 12-102 0z', d, [['deep', [54, 134, 84, 141, 116, 141, 146, 134, 2]]], 3.4, 2.4), front: (c) => ['M114 99q5 16 3 41', 'M86 99q-5 16-3 41'].map((d) => limb(d, 6.6, c)).join('') },
  cape: { name: '망토', art: (c, d, k) => hang(100, 96, k.sway * 0.5, puff('M80 95h40c14 22 24 46 26 70q-46 14-92 0c2-24 12-48 26-70z', c, [['deep', [74, 104, 66, 124, 64, 144, 62, 168, 3.6], [132, 108, 136, 126, 134, 146, 132, 169, 3.6]], ['light', [70, 114, 60, 130, 58, 148, 56, 164, 5]]], 4.6, 3)) },
  tail: { name: '동그란 꼬리', art: () => puff(round(139, 148, 10), '#ffffff', [['deep', [136, 142, 140, 144, 141, 147, 139, 151, 2], [145, 147, 144, 151, 142, 153, 138, 154, 2]]]) },
  fairy: { name: '요정 날개', art: (c, d, k) => sides(114, 112, 0, -k.air * 2, puff('M114 112c8-34 46-48 56-30 6 14-12 28-26 30 14 0 22 12 14 20-12 8-34-2-44-20z', '#cfeaff', [['deep', [116, 111, 132, 94, 150, 82, 167, 80, 2.2], [118, 112, 134, 104, 148, 106, 160, 96, 2], [118, 114, 130, 118, 142, 124, 154, 130, 2]], ['gloss', [122, 100, 132, 88, 146, 80, 158, 79, 3]]]) + P(round(146, 92, 9, 7), '#ffd3ea') + P(round(142, 124, 6, 4), '#ffd3ea')) },
};
// 고르는 부위. 저장 값은 물건의 이름표(예: hair 'bob')와 색 번호다. 이름표는 한번 정하면 바꾸지 않고, 색은 목록 끝에만 더한다
const part = (name, items, colors) => ({ name, items, ...(colors && { colors }) });
const PARTS = {
  hair: part('헤어', HAIR, 'hair'), eyes: part('눈', EYES), mouth: part('입', MOUTH), face: part('얼굴 장식', FACE), hat: part('모자', HAT, 'cloth'), top: part('윗옷', TOP, 'cloth'),
  bottom: part('아래옷', BOTTOM, 'cloth'), shoes: part('신발', SHOES, 'cloth'), hand: part('손', HAND, 'cloth'), back: part('등', BACK, 'cloth'),
  dance: part('춤', Object.fromEntries(Object.entries(MOVES).filter(([, move]) => move.dance))),
};
const EMPTY = { skin: 1, hair: 'part', hairColor: 2, hairLength: 50, eyes: 'dot', mouth: 'cat', face: 'none', hat: 'none', hatColor: 3, top: 'tee', topColor: 0, bottom: 'pants', bottomColor: 8, shoes: 'sneakers', shoesColor: 0, hand: 'none', handColor: 5, back: 'none', backColor: 3, dance: 'nod', keepFace: false }; // hairLength: 머리 길이 0~100, 50이면 그린 그대로. keepFace: 춤이 눈과 입을 바꾸지 않는다
// 색은 팔레트의 번호이거나 직접 고른 '#rrggbb'
const indexed = (list, i) => (Number.isInteger(i) && i >= 0 && i < list.length) || (typeof i === 'string' && /^#[0-9a-f]{6}$/.test(i));
const colorAt = (list, i) => (typeof i === 'string' ? i : list[i][0]);
function check(raw) {
  if (!raw || typeof raw !== 'object' || !indexed(COLORS.skin, raw.skin)) return null;
  if (raw.keepFace !== undefined && typeof raw.keepFace !== 'boolean') return null;
  const hairLength = raw.hairLength ?? 50; if (!Number.isInteger(hairLength) || hairLength < 0 || hairLength > 100) return null;
  const clean = { skin: raw.skin, hairLength, keepFace: raw.keepFace ?? false };
  for (const [key, { items, colors }] of Object.entries(PARTS)) {
    if (typeof raw[key] !== 'string' || !Object.hasOwn(items, raw[key]) || (colors && !indexed(COLORS[colors], raw[`${key}Color`]))) return null;
    clean[key] = raw[key];
    if (colors) clean[`${key}Color`] = raw[`${key}Color`];
  }
  return clean;
}
function read(text) { try { return check({ ...EMPTY, ...JSON.parse(text) }) ?? EMPTY; } catch { return EMPTY; } }

// 자세(moves.js)대로 그린다. 순서는 등 → 뒷머리 → 다리 → 치마 → 팔 → 몸통 → 머리이고, 팔은 손이 놓인 곳에 따라 몸통 뒤·몸통 앞·머리 앞으로 간다
function draw(me, pose = {}) {
  const p = { ...REST, ...pose }, k = { sway: p.sway ?? 0, air: p.air ?? 0, cap: CAPS.includes(me.hat), long: me.hairLength ?? 50 };
  const color = (key) => { const c = colorAt(COLORS[PARTS[key].colors], me[`${key}Color`]); return [c, shade(c, 0.84)]; };
  const skin = colorAt(COLORS.skin, me.skin), hairColor = color('hair')[0], hat = HAT[me.hat], hair = HAIR[me.hair].art(hairColor, k);
  const top = TOP[me.top], [cloth, dark] = top.dyed ? [top.dyed, shade(top.dyed, 0.84)] : color('top'), under = top.sleeveColor ?? cloth, body = top.body ?? cloth, edge = top.long ? LONG_EDGE : TORSO_EDGE;
  const bottom = BOTTOM[me.bottom], [low, lowDark] = color('bottom'), shoe = SHOES[me.shoes].art(...color('shoes'), skin), held = HAND[me.hand], back = BACK[me.back];
  // 발은 땅에 남고 몸통만 옮겨지고 기운다. 땅 기준의 발 자리를 몸통 기준으로 바꿔 다리를 잇는다
  const cos = Math.cos(p.lean * RAD), sin = Math.sin(p.lean * RAD);
  const toBody = (x, y) => { const dx = x - p.bx - 100, dy = y - p.by - 138; return [100 + dx * cos + dy * sin, 138 - dx * sin + dy * cos]; };
  // 관절이 있는 몸: 윗옷 밑단이 허리까지 올라가고, 그 아래로 골반이 드러난다. 허벅지는 골반과 한 덩어리로 이어진다
  const tight = p.joint ? 0.8 : 1, turnHip = p.hip * RAD, pelvis = (x, y) => [100 + (x - 100) * Math.cos(turnHip) - (y - 130) * Math.sin(turnHip), 130 + (x - 100) * Math.sin(turnHip) + (y - 130) * Math.cos(turnHip)];
  const seat = p.joint && !bottom.skirt ? [[79, 122], [77, 134], [80, 143], [90, 146], [100, 143], [110, 146], [120, 143], [123, 134], [121, 122]].map(([x, y]) => pelvis(x, y)) : null;
  const inSeat = seat && ((q) => q[2] < 0.6 && within(seat, q));
  const leg = (f, [out, up], toe) => {
    const hip = p.joint ? pelvis(100 + f * RIG.hip[0], RIG.seat) : [100 + f * RIG.hip[0], RIG.hip[1]], ankle = toBody(100 + f * (RIG.foot[0] + out), RIG.foot[1] - up);
    // 허벅지와 종아리 길이는 그대로라, 엉덩이와 발이 가까워진 만큼 무릎이 바깥으로 나온다
    const dx = ankle[0] - hip[0], dy = ankle[1] - hip[1], far = Math.hypot(dx, dy) || 1, poke = p.joint * p.knee * Math.min(17, Math.sqrt(Math.max(0, RIG.thigh ** 2 - far * far / 4)));
    const knee = p.joint ? [hip[0] + dx / 2 + f * poke * dy / far, hip[1] + dy / 2 - f * poke * dx / far] : null, from = knee ?? hip, slant = clamp(Math.atan2(ankle[0] - from[0], ankle[1] - from[1]) / RAD, -50, 50);
    // 디딘 발은 땅에 평평하게, 든 발은 다리를 따라 돈다
    const foot = `<g transform="translate(${n(ankle[0])} ${n(ankle[1])}) rotate(${n(-(slant - p.lean) * clamp(up / 6, 0, 1) * 0.9 - p.lean - f * toe)}) scale(${f} 1) translate(-112.500 -170)">${shoe}</g>`;
    const wear = bottom.leg?.(low, lowDark, { f, hip, ankle, cut: (w0, w1, to) => tube(hip, ankle, w0, w1, 0, to, knee), hide: inSeat }) ?? '';
    return wrap(tube(hip, ankle, ...(bottom.slim ?? [RIG.leg, RIG.leg]), 0, 1, knee), skin, inSeat, 'skin') + (bottom.over ? foot + wear : wear + foot);
  };
  // 팔은 짧고 뭉툭하다. 길이는 늘어나지 않고, 손이 얼굴을 가리지 않게 130도 남짓까지만 올라간다
  const onHead = ([x, y]) => ((x - 100) / (hat.full ? 60 : 50)) ** 2 + ((y - 59) / (hat.full ? 54 : 46)) ** 2 < 1;
  // 팔꿈치는 몸 바깥이나 아래로 나온다
  const fold = (a, b, f) => { const dx = b[0] - a[0], dy = b[1] - a[1], far = Math.hypot(dx, dy) || 1, out = Math.sqrt(Math.max(0, RIG.elbow ** 2 - far * far / 4)) * (f * dy - dx * 0.6 > 0 ? 1 : -1); return [(a[0] + b[0]) / 2 + out * dy / far, (a[1] + b[1]) / 2 - out * dx / far]; };
  const lift = (at, from, f) => (p.flare ? [at[0] + (from[0] + f * 20 - at[0]) * p.flare, at[1] + (from[1] + 1 - at[1]) * p.flare] : at);
  const arm = (f, deg, more, scale, shrug) => {
    const turn = clamp(deg, p.reach ? -150 : -70, 160), long = RIG.arm * clamp(scale, 0.4, 1), slope = p.joint * p.yoke * RAD, from = [100 + f * RIG.shoulder[0] * Math.cos(slope), RIG.shoulder[1] - shrug + f * RIG.shoulder[0] * Math.sin(slope)], hand = [from[0] + f * Math.sin(turn * RAD) * long, from[1] + Math.cos(turn * RAD) * long];
    // 내린 팔은 곧고, 올린 팔은 팔꿈치가 처지고, 몸 앞으로 모은 팔은 팔꿈치가 살짝 나온다
    const bend = f * ((turn < 0 ? RIG.front : clamp((turn - 50) / 400, 0, 0.2)) + more), over = onHead(hand), z = turn < -90 && over ? 2 : turn < 14 ? 1 : over && !p.joint ? 2 : 0, elbow = p.joint ? lift(fold(from, hand, f), from, f) : null, sleeve = p.joint && top.sleeve === 'short' ? [0.25, 18, 17.5] : p.joint && top.paws ? null : p.joint && top.sleeve ? [0.8, ...SLEEVE[top.sleeve].slice(1)] : SLEEVE[top.sleeve], sameCloth = sleeve && under === body, wide = top.paws ? RIG.paw : RIG.limb;
    // 몸통 앞으로 나온 팔은 어깨에서 몸통과 이어진다. 몸통과 같은 색 소매는 소매 끝선만 남긴다
    const joined = (until) => z > 0 && ((q) => q[2] < (p.joint ? (top.paws || (sameCloth && top.sleeve !== 'short') ? 0.3 : 0.16) : until) && within(tight < 1 ? edge.map(([x, y]) => [x, 95 + (y - 95) * tight]) : edge, q));
    // 관절이 있는 몸은 올린 팔을 머리 뒤에 두고, 머리에 가린 아래팔만 앞으로 꺼낸다(어깨까지 앞으로 나오면 두건이나 머리를 덮는다)
    const fore = p.joint && over && z === 0 ? wrap(tube(elbow, hand, wide[0] - 1, wide[1] - 1), top.paws ? cloth : sleeve?.[0] > 0.5 ? under : skin, (q) => q[2] < 0.3 && within(tube(from, hand, wide[0], wide[1], 0, 1, elbow), q), top.paws || sleeve?.[0] > 0.5 ? 'cloth' : 'skin') + (top.paws || !(sleeve?.[0] > 0.5) ? '' : bare(round(n(hand[0]), n(hand[1]), wide[1] / 2 - 1), skin)) : '';
    return { z, hand, fore, art: wrap(tube(from, hand, wide[0], wide[1], bend, 1, elbow), top.paws ? cloth : skin, joined(sleeve ? sleeve[0] + 0.03 : 0.15), top.paws ? 'cloth' : 'skin') + (sleeve ? wrap(tube(from, hand, sleeve[1], sleeve[2], bend, sleeve[0], elbow), under, joined(under === body ? sleeve[0] - 0.01 : 0.15), top.cuff ?? 'hem') + (top.arm?.((w0, w1 = w0, to = sleeve[0]) => tube(from, hand, w0, w1, bend, to, elbow), cloth, joined(0.15)) ?? '') : '') };
  };
  const arms = [arm(-1, p.l, p.lb, p.ll, p.ls), arm(1, p.r, p.rb, p.rl, p.rs)], layer = (z) => arms.filter((a) => a.z === z).map((a) => a.art).join(''), [hx, hy] = arms[1].hand;
  const grip = held.art && !held.strap ? `${held.free ? held.art(color('hand')[0], { ...k, hand: [hx, hy] }) : `<g transform="translate(${n(hx - 138)} ${n(hy - 132)}) rotate(${n(clamp((p.r - 30) * 0.35, -15, 38))} 138 132)">${held.art(color('hand')[0], k)}</g>`}${top.paws ? puff(round(n(hx), n(hy + 1), 7), cloth) : bare(round(n(hx), n(hy + 1), 7), skin)}` : '';
  const head = (art) => `<g transform="rotate(${n(p.tilt)} 100 99) translate(100 99) scale(1.12) translate(-100 -99)">${art}</g>`;
  const eyes = p.eyes === 'shut' ? BLINK : p.eyes === 'joy' ? EYES.smile.art : EYES[me.eyes].art, mouth = p.mouth === 'open' ? SING : p.mouth === 'oh' ? MOUTH.oh.art : MOUTH[me.mouth].art;
  // 눈코입을 한 칸씩 옮기면 고개를 돌린 것처럼 보인다
  const face = `<g transform="translate(${n(p.look[0] * 1.6 / 1.12)} ${n(p.look[1] * 1.6 / 1.12)})">${eyes}${mirror(P(round(hat.full ? 126 : 129, 79, 5.5, 3.6), '#ff9d92'))}${mouth}${FACE[me.face].art}</g>`;
  const wearing = hat.art?.(...color('hat'), hairColor, k) ?? '', [behind, over] = hat.full ? wearing.split('@face') : ['', wearing];
  const front = hat.full ? behind + over.replace('@skin', skin) + face : mirror(bare(round(141, 68, 6.5, 7), skin)) + bare(HEAD, skin) + face + hair.front + (FACE[me.face].ear ?? '') + over;
  const squash = p.sq ? ` translate(100 180) scale(${+(1 + p.sq * 0.6).toFixed(3)} ${+(1 - p.sq).toFixed(3)}) translate(-100 -180)` : '';
  // 가슴: 어깨·팔·머리를 데리고 배 위에서 기울고 밀린다. 윗옷은 배와 가슴 두 토막으로 나눠 겹쳐 그려 틈이 보이지 않는다
  const bent = p.joint && (p.chest || p.cx), up = (art) => (bent && art ? `<g transform="translate(${n(p.cx)} 0) rotate(${n(p.chest)} 100 122)">${art}</g>` : art);
  const shirt = (tight < 1 ? `<g transform="translate(0 95) scale(1 ${tight}) translate(0 -95)">` : '') + sewn(top.long ? LONG : TORSO, body, top.long ? LONG_FOLDS : FOLDS) + top.art(cloth, dark) + (back.front?.(...color('back')) ?? '') + (held.strap ? held.art(color('hand')[0]) : '') + (tight < 1 ? '</g>' : '');
  const cut = (id, y, h) => `<clipPath id="${id}"><path d="M20 ${y}h160v${h}h-160z"/></clipPath><g clip-path="url(#${id})">${shirt}</g>`;
  return `<g stroke-linecap="round" stroke-linejoin="round" transform="translate(${n(p.x)} ${n(p.y)})${squash}"><g transform="translate(${n(p.bx)} ${n(p.by)}) rotate(${n(p.lean)} 100 138)">`
    + up((back.art?.(...color('back'), k) ?? '') + (hat.full ? '' : head(hair.back ?? ''))) + (seat ? wrap(seat, low, null, 'cloth') : '') + leg(-1, p.lf, p.lt) + leg(1, p.rf, p.rt) + (bottom.skirt?.(low, lowDark) ?? '')
    + up(layer(0)) + (bent ? cut('belly', 114, 60) + up(cut('chest', 60, 63)) : shirt)
    + up(layer(1) + (top.collar?.(cloth, dark) ?? '') + head(front) + layer(2) + arms.map((a) => a.fore).join('') + grip) + '</g></g>';
}
// 표정을 그대로 두기로 한 캐릭터는 춤에 적힌 눈과 입을 쓰지 않는다. 쉴 때 눈을 깜빡이는 것은 그대로다
const faced = (me, move, pose) => (me.keepFace && move.dance ? { ...pose, eyes: null, mouth: null } : pose);
// 한 동작을 이루는 그림들과 한 장을 보이는 시간(ms)
function play(me, id) { const move = MOVES[id]; return { step: 60000 / move.bpm / (move.per ?? 4), bpm: move.bpm, frames: sample(id).map((pose) => draw(me, faced(me, move, pose))) }; }
const tempo = (id) => MOVES[id].bpm;
// 춤을 고르는 그림에 쓰는 한 장면
function still(me, id) { const move = MOVES[id]; return draw(me, faced(me, move, sample(id)[Math.round((move.thumb ?? 0) * (move.per ?? 4))])); }
// 관리자 홈의 캐릭터
const BOSS = { ...EMPTY, hair: 'spiky', hairColor: 4, mouth: 'open', face: 'sun', hat: 'crown', top: 'stage', topColor: 10, bottom: 'wide', bottomColor: 1, shoesColor: 5, hand: 'mic', back: 'fairy', dance: 'point' };

export const MINIMI = { PARTS, COLORS, EMPTY, BOSS, RIG, check, read, draw, play, tempo, still };
