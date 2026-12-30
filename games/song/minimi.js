// 내 캐릭터(미니미). 부위마다 따로 고르고, 자세를 받아 그린다. 모두 직접 그린 그림이다.
// 여기서는 굵은 선의 그림(SVG)만 만들고, 화면에서 pixel.js가 도트로 찍는다. 발바닥 가운데가 (100, 180)이다.
// 그리는 규칙: 머리는 크게, 팔다리는 짧고 뭉툭하게(늘이지 않는다). 눈코입은 작게 낮은 곳에 두고, 소품이 눈과 입을 가리지 않게 한다. 기본 몸은 성별·나이를 드러내지 않는다
// 물건을 더하려면 해당 목록에 이름표와 그림을 한 줄 적는다. 소매·바지·소품은 팔다리를 따라가므로 춤마다 따로 그리지 않는다
import { MOVES, REST, sample } from './moves.js';

const shade = (hex, by) => `#${[1, 3, 5].map((i) => Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * by))).toString(16).padStart(2, '0')).join('')}`;
const INK = '#3b3030', WIDE = 3.4, RAD = Math.PI / 180;
// 뼈대. 어깨·엉덩이·발목은 가운데(100)에서 좌우로 떨어진 거리와 높이, 팔 길이, 팔·손(옷이 손을 덮을 때는 paw)과 다리의 굵기
const RIG = { shoulder: [25, 106], arm: 30, limb: [14.5, 15.5], paw: [17, 21], hip: [12, 134], foot: [12.5, 170], leg: 19, thigh: 19, elbow: 17.5, seat: 137, front: -0.1 };
const n = (v) => +v.toFixed(1), clamp = (v, low, high) => Math.max(low, Math.min(high, v));
const F = (d, c) => `<path d="${d}" fill="${c}" stroke="${INK}" stroke-width="${WIDE}"/>`; // 테두리가 있는 면
const P = (d, c, o = 1) => `<path d="${d}" fill="${c}"${o < 1 ? ` opacity="${o}"` : ''}/>`; // 무늬
const I = (d, w = 2.8, c = INK) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}"/>`; // 선
const limb = (d, w, c) => I(d, w + WIDE) + I(d, w - WIDE, c);
const round = (x, y, a, b = a) => `M${x - a} ${y}a${a} ${b} 0 1 0 ${a * 2} 0a${a} ${b} 0 1 0 ${-a * 2} 0z`;
const flip = (art) => `<g transform="matrix(-1 0 0 1 200 0)">${art}</g>`, mirror = (art) => art + flip(art);
// 달린 것(묶은 머리, 귀, 날개)을 붙은 자리에서 돌린다. sides는 오른쪽 그림을 양쪽에 달고, 같이 흔들리며(sway) 바깥으로 들린다(out)
const hang = (x, y, deg, art) => (deg ? `<g transform="rotate(${n(deg)} ${x} ${y})">${art}</g>` : art);
const sides = (x, y, sway, out, art) => hang(x, y, sway - out, art) + flip(hang(x, y, -sway - out, art));

const COLORS = {
  skin: [['#fff3e6', '밝은 피부'], ['#ffeedd', '보통 피부'], ['#f8d6b3', '따뜻한 피부'], ['#dba67c', '구릿빛 피부'], ['#a97555', '짙은 피부']],
  hair: [['#5a4c58', '검정'], ['#7d5648', '진한 갈색'], ['#a9745a', '갈색'], ['#ffb168', '주황'], ['#ffdc7a', '금발'], ['#ee7a68', '빨강'], ['#ffa9c4', '분홍'], ['#b9a0ea', '보라'], ['#86aef0', '파랑'], ['#86cfa6', '초록'], ['#d9d5e2', '은색']],
  cloth: [['#ffffff', '흰색'], ['#5a4c58', '검정'], ['#d0ccd8', '회색'], ['#ff7f78', '빨강'], ['#ffb168', '주황'], ['#ffdc6b', '노랑'], ['#a6d98f', '연두'], ['#9fe0cf', '민트'], ['#9cc4f2', '하늘'], ['#7f9be0', '파랑'], ['#c3a8ee', '보라'], ['#ffc4d2', '분홍'], ['#b98a70', '갈색']],
};
// 머리에 쓰는 것은 모두 머리 기준 자리(얼굴 가운데가 100, 60쯤)에 그린다. k는 달린 것이 늦게 따라오는 정도(sway 좌우, air 위아래)
const parted = 'M56 68C48 30 71 13 100 13s52 17 43 55c-3-3-5-9-6-18-13 2-26-1-34-10-8 9-23 13-39 11-2 6-4 13-8 17z';
const middle = 'M56 78C46 32 71 13 100 13s54 19 44 65c-5-6-7-17-8-29-16-2-29-9-35-20-6 11-19 18-35 20-1 12-5 23-10 29z';
const straight = 'M57 68C48 28 71 13 100 13s52 15 43 55c-3-4-5-9-6-15-24 5-50 5-74 0-1 6-3 11-6 15z';
const spiky = 'M57 70L50 56l8-2L47 38l13 1-4-19 16 7 6-19 14 12 10-18 10 18 14-11 3 18 16-6-5 18 13 0-11 15 8 3-7 13c-3-5-5-10-7-18l-10 8-8-13-10 11-8-12-10 12-8-11-9 13-9-8c-2 8-4 13-7 18z';
const tail = 'M130 28c26-9 39 9 35 33-2 14 5 23-4 36-13-1-20-13-20-27 0-16-9-23-11-42z', pigtail = 'M134 38c20-9 33 6 31 28-1 13 5 21-4 34-13-2-19-14-19-28 0-12-6-19-8-34z';
const shine = (c) => I('M76 32q9-9 21-10', 3.6, shade(c, 1.22));
const curls = [[62, 46, 14], [72, 29, 16], [90, 18, 16], [110, 18, 16], [128, 29, 16], [138, 46, 14], [82, 39, 13], [101, 35, 14], [120, 40, 12]];
const HAIR = {
  bowl: { name: '바가지 머리', art: (c) => ({ front: F(straight, c) + shine(c) }) },
  part: { name: '가르마 머리', art: (c) => ({ front: F(parted, c) + shine(c) }) },
  spiky: { name: '뾰족 머리', art: (c) => ({ front: F(spiky, c) }) },
  shaggy: { name: '샤기컷', art: (c) => ({ back: F('M58 52L46 104l12-4 2 12 12-8h56l12 8 2-12 12 4-12-52z', c), front: F('M55 84C46 32 71 13 100 13s54 19 45 71l-7-10-2-20-9 8-7-13-10 13-10-13-10 13-10-13-9 13-9-8-2 20z', c) }) },
  bob: { name: '단발머리', art: (c) => ({ back: F('M56 48c-11 26-10 50-4 58q48 8 96 0c6-8 7-32-4-58z', c), front: F('M55 84C45 32 71 13 100 13s55 19 45 71c-5-8-8-18-8-30-25 5-49 5-74 0 0 12-3 22-8 30z', c) + shine(c) }) },
  long: { name: '긴 생머리', art: (c) => ({ back: F('M58 48c-12 30-11 54-6 74q48 12 96 0c5-20 6-44-6-74z', c), front: F(middle, c) + shine(c) }) },
  wavy: { name: '웨이브 머리', art: (c) => ({ back: F('M58 44c-16 8-9 19-13 27s-5 12 0 20-5 13 2 21 13 9 20 3q33 7 66 0c7 6 13 5 20-3s-3-13 2-21 4-12 0-20 3-19-13-27z', c), front: F(middle, c) + shine(c) }) },
  pony: { name: '포니테일', art: (c, k) => ({ back: hang(136, 32, k.sway * 1.2 + k.air * 1.5, F(tail, c)) + F(round(138, 34, 6), '#ff9ab2'), front: F(parted, c) + shine(c) }) },
  twin: { name: '양 갈래', art: (c, k) => ({ back: sides(138, 40, k.sway, -k.air * 1.5, F(pigtail, c)), front: F(middle, c) + mirror(F(round(140, 42, 6), '#ff9ab2')) }) },
  bun: { name: '똥머리', art: (c) => ({ back: F(round(100, 6, 15), c), front: F(middle, c) + shine(c) }) },
  perm: { name: '뽀글 머리', art: (c) => ({ front: curls.map(([x, y, r]) => F(round(x, y, r), c)).join('') + curls.map(([x, y, r]) => P(round(x, y, r - WIDE / 2), c)).join('') + shine(c) }) },
  buzz: { name: '짧은 스포츠머리', art: (c) => ({ front: F('M58 58C52 28 74 14 100 14s48 14 42 44c-4-3-6-8-7-13-22-5-48-5-70 0-1 5-3 10-7 13z', c) }) },
};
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
  horn: { name: '뿔테 안경', art: `<g fill="#ffffff" fill-opacity=".5" stroke="${INK}" stroke-width="3.200"><rect x="70" y="60" width="24" height="20" rx="5"/><rect x="106" y="60" width="24" height="20" rx="5"/></g>${I('M94 68h12', 3)}` },
  round: { name: '동그란 안경', art: `<g fill="#ffffff" fill-opacity=".5" stroke="#c98f2f" stroke-width="3"><circle cx="82" cy="70" r="12"/><circle cx="118" cy="70" r="12"/></g>${I('M94 68h12', 3, '#c98f2f')}` },
  sun: { name: '선글라스', art: F('M66 58h68l-3 12q-3 8-13 8t-14-12h-8q-4 12-14 12t-13-8z', '#5a4c70') + I('M74 64l-3 6M112 64l-3 6', 2.6, '#cbbbe6') },
  goggle: { name: '사이버 고글', art: F('M58 55h84v10q-4 10-17 10-14 0-25-5-11 5-25 5-13 0-17-10z', '#7fe3f0') + I('M70 61l-3 7M79 60l-4 10', 3.2, '#ffffff') },
  freckle: { name: '주근깨', art: mirror(P(round(122, 78, 1.6) + round(128, 80, 1.6) + round(126, 75, 1.6), '#c98560')) },
  band: { name: '반창고', art: `<g transform="rotate(-20 126 80)">${F('M116 76h20v8h-20z', '#ffdca8')}${P('M123 77.500h6v5h-6z', '#f0b878')}</g>` },
  mustache: { name: '콧수염', art: P('M100 73q-7-5-15 3 8 4 15-1 7 5 15 1-8-8-15-3z', INK) },
};
const HEAD = 'M59 60C59 34 77 24 100 24s41 10 41 36c3 25-15 39-41 39S56 85 59 60z', HOOD = 'M50 62C48 28 73 12 100 12s52 16 50 50c1 30-20 45-50 45S49 92 50 62z', HOLE = 'M64 64c0-22 15-32 36-32s36 10 36 32c1 20-13 32-36 32S63 84 64 64z';
const fringe = (c) => P('M82 35q9 13 18 3 9 10 18-3-18-6-36 0z', c);
const bandEar = F('M108 16C104-10 110-30 118-30s16 18 9 48z', '#ffffff') + P('M113 10c-2-16 1-31 5-31s8 13 4 32z', '#ffb0c4');
const hoodEar = (c) => `<g transform="rotate(9 100 60)">${F('M112 24c-4-32 2-50 9-50s13 20 9 52z', c)}${P('M117 18c-2-22 1-35 4-35s6 13 4 35z', '#ff9ab2')}</g>`;
// 모자: c 고른 색, d 그 색의 그늘, h 머리 색. full이면 머리를 다 덮고, 그림의 @face 자리에 얼굴이 들어간다
const HAT = {
  none,
  cap: { name: '야구 모자', art: (c, d) => F('M54 48C52 18 74 6 100 6s48 12 46 42q-46-10-92 0z', c) + P(round(100, 28, 9), '#fff') + F('M54 48q46-15 94-2 18 2 22 12-22 4-40-3-38-9-76-7z', d) },
  beanie: { name: '비니', art: (c, d) => F('M54 46C52 14 74 3 100 3s48 11 46 43z', c) + F('M50 38q50-10 100 0v14q-50-10-100 0z', d) + F(round(100, 0, 9), d) },
  bunnyband: { name: '토끼 머리띠', art: (c, d, h, k) => sides(117, 16, k.sway * 0.7, -k.air, bandEar) + I('M57 40Q100-12 143 40', 5, '#ffffff') },
  catears: { name: '고양이 귀', art: (c) => mirror(F('M108 15l27-20 9 36z', c) + P('M118 14l14-10 5 19z', '#ffb0c4')) },
  crown: { name: '왕관', art: () => F('M72 20V-9l14 13 14-19 14 19 14-13v29q-28-8-56 0z', '#ffd44f') + P(round(100, 5, 4), '#ff7f78') + P(round(82, 11, 2.6) + round(118, 11, 2.6), '#7fd0f0') },
  ribbon: { name: '큰 리본', art: (c, d) => `<g transform="rotate(16 124 22)">${F('M124 22c-22-20-28-4-24 10 6 4 16-2 24-10 22-20 28-4 24 10-6 4-16-2-24-10z', c)}${F(round(124, 22, 5), d)}</g>` },
  phones: { name: '헤드폰', art: (c) => I('M57 62C52 0 148 0 143 62', 9.4) + I('M57 62C52 0 148 0 143 62', 2.8, c) + mirror(F('M137 56q0-5 5-5h3q9 0 9 9v10q0 9-9 9h-3q-5 0-5-4z', c)) },
  santa: { name: '산타 모자', art: () => F('M56 44C54 10 82-10 120-6c16 2 26 16 28 28-10-6-14-6-20-6l16 28z', '#ff7f78') + F(round(148, 26, 8), '#ffffff') + F('M50 38q50-10 100 0v14q-50-10-100 0z', '#ffffff') },
  straw: { name: '밀짚모자', art: (c) => F('M66 36C62-4 138-4 134 36z', '#ffe2a0') + F('M66 28q34-8 68 0v10q-34-8-68 0z', c) + F('M34 42q66-26 132 0-66 18-132 0z', '#ffe2a0') },
  flowers: { name: '꽃 화관', art: () => I('M58 42Q100 2 142 42', 5, '#8cc58a') + [[62, 38, '#ffb0c4'], [80, 25, '#ffffff'], [100, 20, '#ffdc6b'], [120, 25, '#ffb0c4'], [138, 38, '#ffffff']].map(([x, y, c]) => F(round(x, y, 7), c) + P(round(x, y, 2.4), '#ffb168')).join('') },
  bunnyhood: { name: '토끼 모자', full: true, art: (c, d, h, k) => sides(126, 28, k.sway * 0.6, -k.air, hoodEar(c)) + F(HOOD, c) + '@face' + F(HOLE, '@skin') + fringe(h) },
  rainhood: { name: '우비 모자', full: true, art: (c, d, h) => F(HOOD, c) + '@face' + F(HOLE, '@skin') + fringe(h) },
};
// 여기부터는 몸 기준 자리. 윗옷은 몸통 위의 무늬만 그리고, 소매는 sleeve(short·long·wide)를 적으면 팔을 따라 자동으로 그려진다.
// long 엉덩이를 덮는 겉옷, sleeveColor 몸통과 다른 소매 색, body 몸통 색, paws 손까지 덮는 옷, collar 앞으로 모은 팔보다도 위에 오는 목둘레
const TORSO = 'M80 95c-8 5-13 22-12 44q32 8 64 0c1-22-4-39-12-44q-20 7-40 0z', LONG = 'M80 95c-10 7-18 34-18 58q38 9 76 0c0-24-8-51-18-58q-20 7-40 0z';
const TORSO_EDGE = [[80, 95], [74, 103], [70, 118], [68, 139], [100, 143], [132, 139], [130, 118], [126, 103], [120, 95], [100, 98.5]], LONG_EDGE = [[80, 95], [72, 106], [65, 128], [62, 153], [100, 157.5], [138, 153], [135, 128], [128, 106], [120, 95], [100, 98.5]];
const mark = (c) => (c === '#ffffff' ? '#ffb0b8' : '#ffffff'); // 흰옷에서도 보이는 무늬 색
const heart = (x, y, s) => `M${x} ${y + 8 * s}C${x - 16 * s} ${y - 2 * s} ${x - 7 * s} ${y - 11 * s} ${x} ${y - 3 * s}c${7 * s} ${-8 * s} ${16 * s} ${s} 0 ${11 * s}z`;
const spark = ['M84 108l2.500 5.500 5.500 2.500-5.500 2.500-2.500 5.500-2.500-5.500-5.500-2.500 5.500-2.500z', 'M113 119l2.500 5.500 5.500 2.500-5.500 2.500-2.500 5.500-2.500-5.500-5.500-2.500 5.500-2.500z'];
const TOP = {
  tee: { name: '반팔 티셔츠', sleeve: 'short', art: () => '' },
  stripe: { name: '줄무늬 티셔츠', sleeve: 'short', art: (c) => P('M70 116q30 6 60 0l1.500 10q-31 6-63 0z', mark(c), 0.9) },
  heart: { name: '하트 티셔츠', sleeve: 'short', art: () => P(heart(100, 121, 1.1), '#ff6f86') },
  hoodie: { name: '후드티', sleeve: 'wide', art: (c, d) => P('M84 122q16 5 32 0l5 13q-21 5-42 0z', d), collar: (c, d) => F('M82 95q18 18 36 0l4 6q-22 23-44 0z', d) },
  school: { name: '교복 재킷', sleeve: 'long', art: () => P('M87 97l13 20 13-20q-13 4-26 0z', '#ffffff') + F('M100 107l-8-5v10zM100 107l8-5v10z', '#ff7f78') + P(round(100, 127, 2) + round(100, 136, 2), '#ffe08a') },
  vest: { name: '니트 조끼', sleeve: 'long', sleeveColor: '#ffffff', art: (c) => P('M87 97l13 14 13-14q-13 4-26 0z', mark(c)) + I('M71 124l7-6 7 6 7-6 8 6 8-6 7 6 7-6 7 6', 3, mark(c)) },
  leather: { name: '가죽 재킷', sleeve: 'long', art: (c, d) => P('M88 97q12 4 24 0l-3 43h-18z', '#ffffff') + I('M88 98l3 41M112 98l-3 41', 2.6) + F('M87 97l-8 8 11 8zM113 97l8 8-11 8z', d) },
  jersey: { name: '농구 유니폼', art: (c) => I('M92 114h8l-5 14M106 114h-1v14', 3.6, mark(c)) + I('M86 97q14 12 28 0', 3.6, mark(c)) },
  overall: { name: '멜빵 바지', sleeve: 'short', sleeveColor: '#fff0c4', body: '#fff0c4', art: (c) => F('M82 118h36l13 2v19q-31 8-62 0v-19z', c) + I('M85 98l2 20M115 98l-2 20', 6, c) + P(round(87, 119, 2.4) + round(113, 119, 2.4), '#ffdc6b') },
  check: { name: '체크 남방', sleeve: 'long', art: (c, d) => I('M85 98l-2 42M115 98l2 42M70 113q30 6 60 0M69 128q31 6 62 0', 3, d) + I('M100 99v43', 2.4) },
  stage: { name: '반짝이 무대옷', sleeve: 'long', art: (c) => [...spark, round(106, 107, 2.2), round(92, 131, 2.2)].map((d) => P(d, c === '#ffffff' ? '#ffd44f' : '#fffbe0')).join('') },
  duffle: { name: '떡볶이 코트', sleeve: 'long', long: true, art: () => I('M100 99v56', 2.4) + [110, 125, 140].map((y) => I(`M91 ${y}h18`, 3.6, '#fff0c4') + P(round(91, y, 2.6) + round(109, y, 2.6), INK)).join('') },
  rain: { name: '우비', sleeve: 'wide', long: true, art: (c, d) => I('M100 99v56', 2.6, d) + P(round(105, 112, 2.2) + round(105, 126, 2.2) + round(105, 140, 2.2), '#ffffff') },
  bunnypj: { name: '토끼 잠옷', sleeve: 'wide', paws: true, art: () => P(round(100, 121, 18, 17), '#fff7f4') },
  dress: { name: '무대 원피스', sleeve: 'short', art: (c) => P('M87 97q13 9 26 0l3 8q-16 8-32 0z', '#ffffff') + P(heart(100, 118, 0.9), '#ff8fae') + I('M69 135q31 8 62 0', 4, mark(c)) },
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
function wrap(points, fill, hide) {
  const d = points.map(([x, y]) => `${n(x)} ${n(y)}`), shown = points.map((p) => !hide || !hide(p)), first = shown.findIndex((on, i) => on && !shown.at(i - 1));
  let line = '';
  if (first < 0) line = shown[0] ? `M${d.join('L')}z` : '';
  else for (let i = 0; i < d.length; i++) { const at = (first + i) % d.length; if (shown[at]) line += (i && shown.at(at - 1) ? 'L' : 'M') + d[at]; }
  return `<path d="M${d.join('L')}z" fill="${fill}"/>${line && `<path d="${line}" fill="none" stroke="${INK}" stroke-width="${WIDE}"/>`}`;
}
const within = (edge, [x, y]) => { let inside = false; for (let i = 0, j = edge.length - 1; i < edge.length; j = i++) { const [xi, yi] = edge[i], [xj, yj] = edge[j]; if (yi > y !== yj > y && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside; } return inside; };
// 소매: [팔의 어디까지, 어깨 쪽 굵기, 끝 굵기]
const SLEEVE = { short: [0.42, 18, 18.5], long: [0.64, 18, 18], wide: [0.64, 19.5, 22] };
// 아래옷: leg는 다리 하나에 입히는 옷(g.cut은 그 다리를 따라가는 토막), skirt는 몸통에 달린 치마. over면 신발 위로 덮는다
const skirt = 'M74 126h52c4 10 9 18 12 24q-38 11-76 0c3-6 8-14 12-24z';
const BOTTOM = {
  pants: { name: '긴바지', leg: (c, d, g) => wrap(g.cut(19.4, 19.4), c, g.hide) },
  shorts: { name: '반바지', leg: (c, d, g) => wrap(g.cut(21, 22, g.hide ? 0.46 : 0.56), c, g.hide) },
  wide: { name: '통바지', over: true, leg: (c, d, g) => wrap(g.cut(22, 28, 0.999), c, g.hide) + I(`M${g.cut(22, 28, 0.86).filter(([, , t]) => t > 0.85).map(([x, y]) => `${n(x)} ${n(y)}`).join('L')}`, 2.6, d) },
  track: { name: '체육복', leg: (c, d, g) => wrap(g.cut(19.4, 19.4), c, g.hide) + I(`M${g.cut(0, 0).slice(2, 11).map(([x, y]) => `${n(x + g.f * 4)} ${n(y)}`).join('L')}`, 3, mark(c)) },
  skirt: { name: '치마', skirt: (c) => F(skirt, c) },
  pleats: { name: '주름치마', skirt: (c, d) => F(skirt, c) + I('M85 134l-5 17M100 136v18M115 134l5 17', 2.6, d) },
  gown: { name: '드레스 치마', skirt: (c) => F('M76 126h48c4 16 12 30 20 40q-44 13-88 0c8-10 16-24 20-40z', c) + I('M63 161q37 10 74 0', 4, '#ffffff') },
};
// 신발은 화면 오른발을 발목(112.5, 170)에 맞춰 그린다. 왼발은 뒤집어 쓴다
const SOLE = 'M103 179c-1-11 4-15 11-15 9 0 16 7 16 13 0 4-3 5-7 5h-16c-3 0-4-1-4-3z';
const SHOES = {
  sneakers: { name: '운동화', art: (c) => F(SOLE, c) + I('M106 177.500h20', 2.6, c === '#ffffff' ? '#c9c4d4' : '#ffffff') },
  loafers: { name: '구두', art: (c) => F(SOLE, c) },
  boots: { name: '부츠', art: (c, d) => F('M102 156h21v10c6 2 9 7 9 11 0 4-3 5-7 5h-19c-3 0-4-1-4-3z', c) + I('M104 162h17', 3, d) },
  slippers: { name: '슬리퍼', art: (c, d, skin) => F(SOLE, c) + P('M106 168q4-3 8-2l-2 6h-6.500z', skin) },
  bunny: { name: '토끼 실내화', art: () => F('M110 166c-3-12 0-18 3-18s5 8 3 18zM118 166c1-12 5-17 8-15s2 9-3 17z', '#ffffff') + F(SOLE, '#ffffff') + P(round(120, 173, 1.6), INK) + P(round(126, 175, 1.8), '#ffb0c4') },
};
// 손에 드는 것은 화면 오른손(138, 132)에 맞춰 그린다. 팔을 따라 움직인다. strap이면 손이 아니라 몸에 메고, free면 손 자리(k.hand)를 받아 직접 그린다
const HAND = {
  none,
  mic: { name: '마이크', art: () => limb('M138 136v-10', 7, '#7a7288') + F(round(138, 116, 8), '#e6e2ee') },
  stick: { name: '응원봉', art: (c) => limb('M138 138v-14', 6, '#ffffff') + P(round(138, 106, 20), c, 0.3) + F(round(138, 108, 12), c) + P(heart(138, 108, 0.8), '#ffffff') },
  balloon: { name: '풍선', free: true, art: (c, k) => { const [x, y] = k.hand, to = 166 - k.sway * 0.3, top = y - 62; return I(`M${n(x)} ${n(y)}Q${n(x + 6)} ${n(y - 26)} ${n(to)} ${n(top + 13)}`, 2) + F(`M${n(to)} ${n(top + 14)}c-14-6-16-29 0-31 16 2 14 25 0 31z`, c) + P(round(n(to - 5), n(top - 7), 2.4, 4), '#ffffff', 0.8); } },
  bouquet: { name: '꽃다발', art: () => F('M126 116h26l-13 28z', '#fff0c4') + F(round(130, 112, 7), '#ffb0c4') + F(round(148, 112, 7), '#ff7f78') + F(round(139, 105, 7), '#ffffff') },
  guitar: { name: '기타', strap: true, art: () => `<g transform="rotate(-24 100 128)">${limb('M112 122L172 122', 6, '#a9745a')}${F('M168 115h13v14h-13z', '#7d5648')}${F('M78 112c10-8 18 0 26-2 12-2 18 6 18 13s-6 15-18 13c-8-2-16 6-26-2-9-7-9-15 0-22z', '#ff7f78')}${P(round(103, 123, 5), INK)}${I('M86 117v12', 3.4, '#ffffff')}</g>` },
  coffee: { name: '커피', art: () => F('M129 116h18l-3 22h-12z', '#ffffff') + F('M127 110h22v7h-22z', '#b98a70') + P('M132 122h12l-1 8h-10z', '#a6d98f') },
  cdp: { name: 'CD 플레이어', art: () => I('M144 112C156 104 150 92 142 84', 2.2) + F(round(142, 120, 13), '#a9c8ee') + F(round(142, 119, 7), '#f4f8fd') + P(round(142, 119, 2.2), INK) },
  heart: { name: '하트', art: () => F(heart(140, 118, 1.5), '#ff7f94') + P(round(133, 112, 2.6), '#ffffff', 0.9) },
  trophy: { name: '트로피', art: () => I('M126 104q-10 2-4 10l6 4M150 104q10 2 4 10l-6 4', 3) + F('M124 98h28l-4 18-7 6 1 8h6v7h-20v-7h6l1-8-7-6z', '#ffd44f') + P('M130 102h4v10h-4z', '#fff6c8') },
};
// 등에 다는 것. front는 몸통 앞으로 오는 끈
const BACK = {
  none,
  angel: { name: '천사 날개', art: (c, d, k) => sides(116, 112, 0, -k.air * 2, F('M116 112c16-26 40-32 56-22-2 6-4 8-8 10 4 2 4 8-4 10 2 6-4 10-12 9-2 6-20 8-32 5z', '#ffffff')) },
  devil: { name: '악마 날개', art: (c, d, k) => sides(116, 112, 0, -k.air * 2, F('M116 112c10-22 32-34 56-32-6 8-4 16 0 24-10-4-14 0-16 8-8-6-14-2-16 6-6-4-14-2-24 0z', '#7a6590')) },
  bag: { name: '책가방', art: (c, d) => F('M58 96q42-10 84 0 9 6 9 18v34q-51 12-102 0v-34q0-12 9-18z', c) + F('M49 128q51 10 102 0v20q-51 12-102 0z', d), front: (c) => mirror(I('M114 99q5 16 3 41', 9.4) + I('M114 99q5 16 3 41', 3.6, c)) },
  cape: { name: '망토', art: (c, d, k) => hang(100, 96, k.sway * 0.5, F('M80 95h40c14 22 24 46 26 70q-46 14-92 0c2-24 12-48 26-70z', c)) },
  tail: { name: '동그란 꼬리', art: () => F(round(139, 148, 10), '#ffffff') },
  fairy: { name: '요정 날개', art: (c, d, k) => sides(114, 112, 0, -k.air * 2, F('M114 112c8-34 46-48 56-30 6 14-12 28-26 30 14 0 22 12 14 20-12 8-34-2-44-20z', '#d9f0ff') + P(round(146, 92, 9, 7), '#ffd3ea') + P(round(142, 124, 6, 4), '#ffd3ea')) },
};
// 고르는 부위. 저장 값은 물건의 이름표(예: hair 'bob')와 색 번호다. 이름표는 한번 정하면 바꾸지 않고, 색은 목록 끝에만 더한다
const part = (name, items, colors) => ({ name, items, ...(colors && { colors }) });
const PARTS = {
  hair: part('헤어', HAIR, 'hair'), eyes: part('눈', EYES), mouth: part('입', MOUTH), face: part('얼굴 장식', FACE), hat: part('모자', HAT, 'cloth'), top: part('윗옷', TOP, 'cloth'),
  bottom: part('아래옷', BOTTOM, 'cloth'), shoes: part('신발', SHOES, 'cloth'), hand: part('손', HAND, 'cloth'), back: part('등', BACK, 'cloth'),
  dance: part('춤', Object.fromEntries(Object.entries(MOVES).filter(([, move]) => move.dance))),
};
const EMPTY = { skin: 1, hair: 'part', hairColor: 2, eyes: 'dot', mouth: 'cat', face: 'none', hat: 'none', hatColor: 3, top: 'tee', topColor: 0, bottom: 'pants', bottomColor: 8, shoes: 'sneakers', shoesColor: 0, hand: 'none', handColor: 5, back: 'none', backColor: 3, dance: 'nod' };
// 색은 팔레트의 번호이거나 직접 고른 '#rrggbb'
const indexed = (list, i) => (Number.isInteger(i) && i >= 0 && i < list.length) || (typeof i === 'string' && /^#[0-9a-f]{6}$/.test(i));
const colorAt = (list, i) => (typeof i === 'string' ? i : list[i][0]);
function check(raw) {
  if (!raw || typeof raw !== 'object' || !indexed(COLORS.skin, raw.skin)) return null;
  const clean = { skin: raw.skin };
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
  const p = { ...REST, ...pose }, k = { sway: p.sway ?? 0, air: p.air ?? 0 };
  const color = (key) => { const c = colorAt(COLORS[PARTS[key].colors], me[`${key}Color`]); return [c, shade(c, 0.84)]; };
  const skin = colorAt(COLORS.skin, me.skin), hairColor = color('hair')[0], hat = HAT[me.hat], hair = HAIR[me.hair].art(hairColor, k);
  const top = TOP[me.top], [cloth, dark] = color('top'), under = top.sleeveColor ?? cloth, body = top.body ?? cloth, edge = top.long ? LONG_EDGE : TORSO_EDGE;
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
    return wrap(tube(hip, ankle, RIG.leg, RIG.leg, 0, 1, knee), skin, inSeat) + (bottom.over ? foot + wear : wear + foot);
  };
  // 팔은 짧고 뭉툭하다. 길이는 늘어나지 않고, 손이 얼굴을 가리지 않게 130도 남짓까지만 올라간다
  const onHead = ([x, y]) => ((x - 100) / (hat.full ? 60 : 50)) ** 2 + ((y - 59) / (hat.full ? 54 : 46)) ** 2 < 1;
  // 팔꿈치는 몸 바깥이나 아래로 나온다
  const fold = (a, b, f) => { const dx = b[0] - a[0], dy = b[1] - a[1], far = Math.hypot(dx, dy) || 1, out = Math.sqrt(Math.max(0, RIG.elbow ** 2 - far * far / 4)) * (f * dy - dx * 0.6 > 0 ? 1 : -1); return [(a[0] + b[0]) / 2 + out * dy / far, (a[1] + b[1]) / 2 - out * dx / far]; };
  const arm = (f, deg, more, scale, shrug) => {
    const turn = clamp(deg, -70, 160), long = RIG.arm * clamp(scale, 0.4, 1), slope = p.joint * p.yoke * RAD, from = [100 + f * RIG.shoulder[0] * Math.cos(slope), RIG.shoulder[1] - shrug + f * RIG.shoulder[0] * Math.sin(slope)], hand = [from[0] + f * Math.sin(turn * RAD) * long, from[1] + Math.cos(turn * RAD) * long];
    // 내린 팔은 곧고, 올린 팔은 팔꿈치가 처지고, 몸 앞으로 모은 팔은 팔꿈치가 살짝 나온다
    const bend = f * ((turn < 0 ? RIG.front : clamp((turn - 50) / 400, 0, 0.2)) + more), over = onHead(hand), z = turn < 14 ? 1 : over && !p.joint ? 2 : 0, elbow = p.joint ? fold(from, hand, f) : null, sleeve = p.joint && top.sleeve === 'short' ? [0.25, 18, 17.5] : p.joint && top.paws ? null : p.joint && top.sleeve ? [0.8, ...SLEEVE[top.sleeve].slice(1)] : SLEEVE[top.sleeve], sameCloth = sleeve && under === body, wide = top.paws ? RIG.paw : RIG.limb;
    // 몸통 앞으로 나온 팔은 어깨에서 몸통과 이어진다. 몸통과 같은 색 소매는 소매 끝선만 남긴다
    const joined = (until) => z > 0 && ((q) => q[2] < (p.joint ? (top.paws || (sameCloth && top.sleeve !== 'short') ? 0.3 : 0.16) : until) && within(tight < 1 ? edge.map(([x, y]) => [x, 95 + (y - 95) * tight]) : edge, q));
    // 관절이 있는 몸은 올린 팔을 머리 뒤에 두고, 머리에 가린 아래팔만 앞으로 꺼낸다(어깨까지 앞으로 나오면 두건이나 머리를 덮는다)
    const fore = p.joint && over && z === 0 ? wrap(tube(elbow, hand, wide[0] - 1, wide[1] - 1), top.paws || sleeve?.[0] > 0.5 ? cloth : skin, (q) => q[2] < 0.3 && within(tube(from, hand, wide[0], wide[1], 0, 1, elbow), q)) + (top.paws || !(sleeve?.[0] > 0.5) ? '' : F(round(n(hand[0]), n(hand[1]), wide[1] / 2 - 1), skin)) : '';
    return { z, hand, fore, art: wrap(tube(from, hand, wide[0], wide[1], bend, 1, elbow), top.paws ? cloth : skin, joined(sleeve ? sleeve[0] + 0.03 : 0.15)) + (sleeve ? wrap(tube(from, hand, sleeve[1], sleeve[2], bend, sleeve[0], elbow), under, joined(under === body ? sleeve[0] - 0.01 : 0.15)) : '') };
  };
  const arms = [arm(-1, p.l, p.lb, p.ll, p.ls), arm(1, p.r, p.rb, p.rl, p.rs)], layer = (z) => arms.filter((a) => a.z === z).map((a) => a.art).join(''), [hx, hy] = arms[1].hand;
  const grip = held.art && !held.strap ? `${held.free ? held.art(color('hand')[0], { ...k, hand: [hx, hy] }) : `<g transform="translate(${n(hx - 138)} ${n(hy - 132)}) rotate(${n(clamp((p.r - 30) * 0.35, -15, 38))} 138 132)">${held.art(color('hand')[0], k)}</g>`}${F(round(n(hx), n(hy + 1), 7), top.paws ? cloth : skin)}` : '';
  const head = (art) => `<g transform="rotate(${n(p.tilt)} 100 99) translate(100 99) scale(1.12) translate(-100 -99)">${art}</g>`;
  const eyes = p.eyes === 'shut' ? BLINK : p.eyes === 'joy' ? EYES.smile.art : EYES[me.eyes].art, mouth = p.mouth === 'open' ? SING : p.mouth === 'oh' ? MOUTH.oh.art : MOUTH[me.mouth].art;
  // 눈코입을 한 칸씩 옮기면 고개를 돌린 것처럼 보인다
  const face = `<g transform="translate(${n(p.look[0] * 1.6 / 1.12)} ${n(p.look[1] * 1.6 / 1.12)})">${eyes}${mirror(P(round(hat.full ? 126 : 129, 79, 5.5, 3.6), '#ff9d92'))}${mouth}${FACE[me.face].art}</g>`;
  const wearing = hat.art?.(...color('hat'), hairColor, k) ?? '', [behind, over] = hat.full ? wearing.split('@face') : ['', wearing];
  const front = hat.full ? behind + over.replace('@skin', skin) + face : mirror(F(round(141, 68, 6.5, 7), skin)) + F(HEAD, skin) + face + hair.front + over;
  const squash = p.sq ? ` translate(100 180) scale(${+(1 + p.sq * 0.6).toFixed(3)} ${+(1 - p.sq).toFixed(3)}) translate(-100 -180)` : '';
  // 가슴: 어깨·팔·머리를 데리고 배 위에서 기울고 밀린다. 윗옷은 배와 가슴 두 토막으로 나눠 겹쳐 그려 틈이 보이지 않는다
  const bent = p.joint && (p.chest || p.cx), up = (art) => (bent && art ? `<g transform="translate(${n(p.cx)} 0) rotate(${n(p.chest)} 100 122)">${art}</g>` : art);
  const shirt = (tight < 1 ? `<g transform="translate(0 95) scale(1 ${tight}) translate(0 -95)">` : '') + F(top.long ? LONG : TORSO, body) + top.art(cloth, dark) + (back.front?.(...color('back')) ?? '') + (held.strap ? held.art() : '') + (tight < 1 ? '</g>' : '');
  const cut = (id, y, h) => `<clipPath id="${id}"><path d="M20 ${y}h160v${h}h-160z"/></clipPath><g clip-path="url(#${id})">${shirt}</g>`;
  return `<g stroke-linecap="round" stroke-linejoin="round" transform="translate(${n(p.x)} ${n(p.y)})${squash}"><g transform="translate(${n(p.bx)} ${n(p.by)}) rotate(${n(p.lean)} 100 138)">`
    + up((back.art?.(...color('back'), k) ?? '') + (hat.full ? '' : head(hair.back ?? ''))) + (seat ? wrap(seat, low) : '') + leg(-1, p.lf, p.lt) + leg(1, p.rf, p.rt) + (bottom.skirt?.(low, lowDark) ?? '')
    + up(layer(0)) + (bent ? cut('belly', 114, 60) + up(cut('chest', 60, 63)) : shirt)
    + up(layer(1) + (top.collar?.(cloth, dark) ?? '') + head(front) + layer(2) + arms.map((a) => a.fore).join('') + grip) + '</g></g>';
}
// 한 동작을 이루는 그림들과 한 장을 보이는 시간(ms)
function play(me, id) { const move = MOVES[id]; return { step: 60000 / move.bpm / (move.per ?? 4), bpm: move.bpm, frames: sample(id).map((pose) => draw(me, pose)) }; }
const tempo = (id) => MOVES[id].bpm;
// 춤을 고르는 그림에 쓰는 한 장면
function still(me, id) { const move = MOVES[id]; return draw(me, sample(id)[Math.round((move.thumb ?? 0) * (move.per ?? 4))]); }
// 관리자 홈의 캐릭터
const BOSS = { ...EMPTY, hair: 'spiky', hairColor: 4, mouth: 'open', face: 'sun', hat: 'crown', top: 'stage', topColor: 10, bottom: 'wide', bottomColor: 1, shoesColor: 5, hand: 'mic', back: 'fairy', dance: 'point' };

export const MINIMI = { PARTS, COLORS, EMPTY, BOSS, RIG, check, read, draw, play, tempo, still };
