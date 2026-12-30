// 미니미의 동작(쉬는 모습과 춤). 박자마다 자세를 적어 두면 그 사이는 부드럽게 이어진다.
// 새 춤은 MOVES에 한 덩어리를 더하면 된다. 그리는 쪽(minimi.js)은 고칠 것이 없다
// 자세에 쓰는 값(적지 않으면 서 있는 자세). 왼쪽·오른쪽은 화면에서 보이는 쪽이다
//   x, y         온몸 옮기기. y가 음수면 뛰어오른다
//   bx, by       발은 땅에 둔 채 몸만 옮기기. by가 양수면 무릎을 굽힌다
//   lean, sq     몸 기울기, 눌림(양수는 납작하게, 음수는 길쭉하게)
//   tilt, look   고개 기울기, 눈코입이 향하는 쪽 [가로, 세로](도트 수)
//   l, r         왼팔·오른팔 각도. 0 아래, 22 차렷, 90 옆, 130 만세. 음수면 몸 앞으로 모은다
//   lb, rb       팔 굽히기. 음수면 팔꿈치가 바깥으로 나온다
//   ll, rl       팔 길이. 앞으로 내민 팔은 1보다 작게 쓴다(1보다 길어지지는 않는다)
//   lf, rf       왼발·오른발 [바깥으로, 위로]
//   joint        1이면 골반·무릎·팔꿈치가 꺾이는 몸으로 그린다. 0이면 곧은 팔다리
//   knee         무릎이 향하는 쪽. 1은 바깥으로 활짝, 음수는 안으로 오므린다. joint가 1일 때만 쓴다
//   chest, cx    가슴 기울기와 옆으로 밀기. 배와 골반은 그대로 있다. joint가 1일 때만 쓴다
//   yoke         어깨선 기울기. 양수면 화면 왼쪽 어깨가 올라간다. 머리는 따라가지 않는다. joint가 1일 때만 쓴다
//   hip          골반 기울기(몸통 기준). 양수면 화면 왼쪽 골반이 올라간다. joint가 1일 때만 쓴다
//   ls, rs       왼어깨·오른어깨를 으쓱 올리는 높이. joint가 1일 때만 쓴다
//   lt, rt       왼발목·오른발목. 양수면 발끝을 든다. joint가 1일 때만 쓴다
//   eyes, mouth  표정. 'shut' 'joy' / 'open' 'oh'. 같은 줄의 다음 자세까지 이어진다
export const REST = { x: 0, y: 0, bx: 0, by: 0, lean: 0, sq: 0, tilt: 0, look: [0, 0], l: 22, r: 22, lb: 0, rb: 0, ll: 1, rl: 1, lf: [0, 0], rf: [0, 0], joint: 0, knee: 1, hip: 0, chest: 0, cx: 0, yoke: 0, ls: 0, rs: 0, lt: 0, rt: 0, eyes: null, mouth: null };
const ZERO = Object.fromEntries(Object.entries(REST).map(([key, v]) => [key, Array.isArray(v) ? [0, 0] : typeof v === 'number' ? 0 : null]));
// 다음 자세로 넘어가는 빠르기. pop은 앞 자세로 반 박자 버티다 탁 넘어간다(춤의 맺고 끊음)
const EASE = { smooth: (u) => u * u * (3 - 2 * u), out: (u) => 1 - (1 - u) ** 2, in: (u) => u * u, hit: (u) => u ** 3, line: (u) => u, hold: () => 0, pop: (u) => (u < 0.5 ? 0 : 1 - (2 - 2 * u) ** 2) };
// 좌우를 뒤집은 자세
export function flip(p) {
  const out = { ...p };
  for (const [a, b] of [['l', 'r'], ['ls', 'rs'], ['lt', 'rt'], ['lb', 'rb'], ['ll', 'rl'], ['lf', 'rf']]) { delete out[a]; delete out[b]; if (p[b] !== undefined) out[a] = p[b]; if (p[a] !== undefined) out[b] = p[a]; }
  for (const key of ['x', 'bx', 'lean', 'tilt', 'hip', 'chest', 'cx', 'yoke']) if (p[key] !== undefined) out[key] = -p[key];
  if (p.look) out.look = [-p.look[0], p.look[1]];
  return out;
}

// 박자마다 무릎을 굽혔다 펴는 기본 반동. 춤마다 겹쳐 쓴다
const BOUNCE = { every: 1, add: true, keys: [[0, { by: 3.2, sq: 0.03 }, 'out'], [0.5, {}]] };
const LIGHT = { every: 1, add: true, keys: [[0, { by: 1.6 }, 'out'], [0.5, {}]] };

const side = { bx: -3.2, tilt: -7, look: [-1, 0], l: 40, r: 22 };
const up = { r: 130, l: 20, bx: -3.2, lean: 4, tilt: 6, look: [1, -1], mouth: 'open' }, down = { r: -38, l: 36, bx: 3.2, lean: -4, tilt: -6, look: [-1, 1] };
const kick = { y: -3.2, rf: [11.2, 8], lean: -6, bx: -3.2, l: 86, r: 18, tilt: -4, look: [1, 0], mouth: 'open' }, ready = { by: 3.2, l: 42, r: 42 };
const sway = { l: 122, r: 134, lean: -6, bx: 3.2, tilt: -6, look: [-1, 0] };
// 말춤: 디딜 때 주저앉고, 까치발로 솟으며 반대 다리를 옆으로 차올린다(딛는 발은 오른발·왼발·오른발·오른발, 왼발·오른발·왼발·왼발).
// 엇갈린 손목은 다리와 함께 배에서 턱 밑까지 퍼올렸다가 떨어뜨린다
const STEPS = [1, -1, 1, 1, -1, 1, -1, -1];
const feet = (on, stand, free, heel, toe) => (on > 0 ? { rf: stand, lf: free, rt: heel, lt: toe } : { lf: stand, rf: free, lt: heel, rt: toe });
const gallop = STEPS.flatMap((on, beat) => {
  const look = [-on, 0], mouth = beat % 4 === 3 ? 'open' : null;
  return [
    [beat, { by: 7.2, sq: 0.06, bx: on * 1.6, hip: on * 2, look, mouth, ls: 0, rs: 0, ...feet(on, [8, 0], [8, 0], 0, 0) }, 'hit'],
    [beat + 0.16, { by: 6.4, sq: 0.05, bx: on * 4, lean: on * 1, hip: on * 5, chest: on * -3, yoke: on * -2, look, mouth, ...feet(on, [8, 0], [10.4, 4.8], 0, -14) }],
    [beat + 0.46, { y: -4.8, sq: -0.03, bx: on * 7.2, lean: on * 3, hip: on * 13, chest: on * -8, cx: on * 1.6, yoke: on * -5, tilt: on * -3, ls: 2.4, rs: 2.4, look, mouth, ...feet(on, [8, 2.4], [17.6, 20.8], -12, -10) }, 'out'],
    [beat + 0.64, { y: -4, sq: -0.02, bx: on * 7.2, lean: on * 3, hip: on * 13, chest: on * -8, cx: on * 1.6, yoke: on * -5, tilt: on * -3, ls: 2.4, rs: 2.4, look, mouth, ...feet(on, [8, 2.4], [16.8, 19.2], -10, 8) }],
    [beat + 0.86, { by: 2.4, bx: on * 4, lean: on * 1, hip: on * 5, chest: on * -3, yoke: on * -2, look, mouth, ...feet(on, [8, 0], [11.2, 8], 0, 18) }, 'in'],
  ];
});
// 앞 네 박자는 엇갈린 두 손을 퍼올리고, 뒤 네 박자는 오른손을 들어 돌린다
const reins = [0, 1, 2, 3].flatMap((beat) => [[beat, { l: -36, r: -32, ll: 0.8, rl: 0.8 }, 'hit'], [beat + 0.5, { l: -84, r: -78, ll: 0.72, rl: 0.72 }, 'out'], [beat + 0.66, { l: -80, r: -74, ll: 0.72, rl: 0.72 }], [beat + 0.94, { l: -40, r: -36, ll: 0.8, rl: 0.8 }, 'in']]);
const lasso = Array.from({ length: 32 }, (_, i) => { const turn = i / 8 * 2 * Math.PI; return [4.2 + i / 8 * 0.93, { l: -50 + 12 * Math.cos(turn), ll: 0.76, r: 128 + 12 * Math.sin(turn), rl: 0.84 + 0.1 * Math.cos(turn) }, 'line']; });

// 한 팔은 가슴 앞을 막고 한 팔은 위로 세운다(팔찌로 막는 동작)
const guard = { l: -66, r: 124, rl: 0.85, bx: -3.2, lean: -3, tilt: -6, look: [1, 0] }, gasp = { l: 140, r: 140, ll: 0.8, rl: 0.8, tilt: -8, bx: -3.2, mouth: 'oh' };
const apart = { l: 30, r: 30 }, together = { l: -48, r: -48 }, poke = { r: 104, l: -40, lean: 5, bx: 3.2, tilt: 6, look: [1, 0], mouth: 'open' };
const hip = { bx: -6.4, lean: 9, tilt: -8, look: [-1, 0] };
const paw = { l: 138, r: -50, rl: 0.8, tilt: 7, lean: 3, bx: -4.8, look: [-1, -1] };
const tap = { y: -3.2, rf: [-9.6, 11.2], lean: 4, tilt: 6, l: 96, r: 70, look: [0, 1] };
// 시위를 당겼다(draws) 놓는다(shot)
const draws = { l: 90, r: -24, rl: 0.6, bx: 3.2, lean: -4, tilt: -3, look: [-2, 0] }, shot = { l: 96, r: 84, bx: -3.2, lean: 4, tilt: -6, look: [-2, 0], mouth: 'open' };
const tied = { l: -64, r: -50, bx: -4.8, lean: -6, tilt: 7, look: [-1, 1] }, freed = { y: -1.6, l: 128, r: 128, lf: [3.2, 0], rf: [3.2, 0], mouth: 'open' };
// 가슴 앞에서 두 손을 감아 돌리는 자세들. from 박자부터 len 박자 동안 반 박자에 반 바퀴씩 돈다
const reel = (from, len) => Array.from({ length: len * 4 }, (_, i) => { const a = i / 2 * Math.PI; return [from + i / 4, { l: -48 + 14 * Math.sin(a), r: -48 - 14 * Math.sin(a), ll: 0.8 + 0.2 * Math.cos(a), rl: 0.8 - 0.2 * Math.cos(a) }, 'line']; });
// 감던 두 팔을 한쪽으로 곧게 내지르고 발을 끈다
const thrust = { l: -66, r: 96, bx: 6.4, lean: 7, tilt: 4, look: [2, 0], lf: [8, 0], mouth: 'open' }, wind = { bx: -4.8, lean: -6, tilt: -5, look: [1, 0], by: 3.2 };

const dig = { lf: [-8, 14.4], by: 1.6, bx: 3.2, lean: 3, tilt: 5, look: [-1, 1] };
const scrub = { l: -70, r: -14, by: 4.8, sq: 0.07, look: [0, 2], tilt: 5 }, scrubUp = { l: -14, r: -70, sq: -0.02, look: [0, -1], tilt: -5 };
const swish = { l: -58, r: 88, bx: 3.2, lean: 3, tilt: 8, look: [2, 0] };
const stagger = { x: -3.2, bx: -3.2, lean: -9, tilt: -7, l: 58, r: 8, rf: [4.8, 8], look: [1, 1] };
const slap = { l: 8, r: 8, lb: -0.35, rb: -0.35, ll: 0.8, rl: 0.8 }, spread = { l: 44, r: 44 };
const waist = { l: 46, r: 46, lb: -0.7, rb: -0.7, ll: 0.62, rl: 0.62 };
const sweep = { l: -60, r: 100, bx: 6.4, lean: 8, tilt: 5, look: [2, 0], lf: [4.8, 0], mouth: 'open' }, high = { y: -4.8, l: 138, r: 138, sq: -0.03, look: [0, -1], mouth: 'open' }, gather = { by: 4.8, sq: 0.05, l: -56, r: -56, ll: 0.8, rl: 0.8, look: [0, 1] };
const run = { rf: [1.6, 9.6], lf: [6.4, 0], y: -1.6, bx: 1.6, lean: 3, l: 62, r: -46, ll: 0.8, rl: 0.8, look: [1, 0] };
// 손을 세우고 두 팔로 번갈아 작은 원을 그린다
const circles = Array.from({ length: 8 }, (_, i) => { const a = i / 4 * Math.PI; return [i / 4, { l: 112 + 24 * Math.sin(a), ll: 0.78 + 0.2 * Math.cos(a), r: 112 - 24 * Math.sin(a), rl: 0.78 - 0.2 * Math.cos(a) }, 'line']; });

// name 이름, bpm 빠르기, beats 한 바퀴의 박자 수, per 한 박자를 몇 장으로 그릴지(기본 4), thumb 고르는 그림에 쓸 박자
// tracks는 따로 움직이는 줄들이다. 줄마다 자기가 적은 값만 맡고, every를 적으면 그 박자마다 되풀이하며, add면 다른 줄 위에 더한다
export const MOVES = {
  rest: { name: '쉬기', bpm: 143, beats: 16, per: 1, tracks: [[
    [0, {}], [1, { by: 1.6 }], [2, {}], [3, { by: 1.6 }], [4, {}], [5, { by: 1.6 }], [6, {}], [7, { by: 1.6, eyes: 'shut' }],
    [8, {}], [9, { by: 1.6, look: [-1, 0] }], [10, { look: [-1, 0] }], [11, { by: 1.6 }], [12, { tilt: 5 }], [13, { by: 1.6, tilt: 5 }], [14, {}], [15, { by: 1.6, eyes: 'shut' }],
  ]] },
  nod: { name: '까딱까딱', dance: true, bpm: 104, beats: 4, thumb: 1, tracks: [[[0, side], [1, flip(side)], [2, side], [3, { ...flip(side), r: 52, mouth: 'open' }]], BOUNCE] },
  wave: { name: '손 흔들기', dance: true, bpm: 112, beats: 4, thumb: 0.5, tracks: [
    [[0, { tilt: -6, bx: -1.6, look: [1, 0], l: 24, mouth: 'open' }], [2, { tilt: -9, bx: -3.2, look: [1, 0], l: 30 }]],
    { every: 1, keys: [[0, { r: 108 }], [0.5, { r: 134 }]] }, LIGHT,
  ] },
  point: { name: '찌르기', dance: true, bpm: 116, beats: 8, thumb: 0, tracks: [
    [[0, up, 'pop'], [1, down, 'pop'], [2, up, 'pop'], [3, down, 'pop'], [4, flip(up), 'pop'], [5, flip(down), 'pop'], [6, flip(up), 'pop'], [7, flip(down), 'pop']], BOUNCE,
  ] },
  jump: { name: '방방 뛰기', dance: true, bpm: 126, beats: 2, thumb: 1, tracks: [[
    [0, { by: 6.4, sq: 0.1, l: 16, r: 16 }, 'in'],
    [0.5, { y: -11.2, sq: -0.07, l: 104, r: 104, lf: [1.6, 1.6], rf: [1.6, 1.6], mouth: 'open' }, 'out'],
    [1, { y: -17.6, l: 128, r: 128, lf: [4.8, 4.8], rf: [4.8, 4.8], mouth: 'open', eyes: 'joy' }, 'out'],
    [1.5, { y: -9.6, sq: -0.04, l: 116, r: 116, lf: [3.2, 1.6], rf: [3.2, 1.6], mouth: 'open' }, 'in'],
  ]] },
  shake: { name: '도리도리', dance: true, bpm: 126, beats: 4, thumb: 0.5, base: { l: 34, r: 34, lb: -0.7, rb: -0.7 }, tracks: [
    { every: 1, keys: [[0, { look: [-2, 0], tilt: -4 }, 'out'], [0.5, { look: [2, 0], tilt: 4 }, 'out']] },
    { every: 1, keys: [[0, { ll: 0.66, rl: 0.5 }], [0.5, { ll: 0.5, rl: 0.66 }]] },
    [[0, { lf: [0, 3.2], bx: 1.6 }, 'pop'], [1, { rf: [0, 3.2], bx: -1.6 }, 'pop'], [2, { lf: [0, 3.2], bx: 1.6 }, 'pop'], [3, { rf: [0, 3.2], bx: -1.6, mouth: 'open' }, 'pop']], LIGHT,
  ] },
  hooray: { name: '만세 물결', dance: true, bpm: 100, beats: 4, thumb: 1, tracks: [[[0, sway], [1, { ...flip(sway), mouth: 'open' }], [2, sway], [3, { ...flip(sway), mouth: 'open', eyes: 'joy' }]], LIGHT] },
  kick: { name: '발차기 스텝', dance: true, bpm: 118, beats: 4, thumb: 1, tracks: [[[0, ready, 'in'], [1, kick, 'pop'], [2, ready, 'in'], [3, flip(kick), 'pop']]] },
  horse: { name: '말춤', dance: true, bpm: 132, beats: 8, per: 27, thumb: 4.5, base: { joint: 1 }, tracks: [gallop, [...reins, ...lasso]] },

  // 그 시절 노래들의 대표 동작. 기사와 백과의 글을 참고해 자세를 새로 적었다(clap·cuffs는 동작을 적은 글을 못 찾았다)
  cheeks: { name: '어머나춤', dance: true, bpm: 126, beats: 8, thumb: 5, tracks: [[
    [0, guard, 'pop'], [1, flip(guard), 'pop'], [2, guard, 'pop'], [3, flip(guard), 'pop'], [4, gasp, 'pop'], [5, { ...gasp, tilt: 8, bx: 3.2 }], [6, gasp], [7, { ...gasp, tilt: 8, bx: 3.2, eyes: 'joy', mouth: 'open' }],
  ], BOUNCE] },
  clap: { name: '손뼉 콕콕춤', dance: true, bpm: 126, beats: 8, thumb: 2, tracks: [[
    [0, apart, 'out'], [0.5, together, 'in'], [1, apart, 'out'], [1.5, together, 'in'], [2, poke, 'pop'], [3, poke], [4, apart, 'out'], [4.5, together, 'in'], [5, apart, 'out'], [5.5, together, 'in'], [6, flip(poke), 'pop'], [7, flip(poke)],
  ], LIGHT] },
  // 다리를 어깨너비로 벌리고 손을 허리에 짚은 채, 박자마다 무릎을 활짝 열었다 오므리며 옆으로 네 걸음씩 간다
  crab: { name: '게다리춤', dance: true, bpm: 100, beats: 8, per: 36, thumb: 0.14, base: { joint: 1, l: -12, r: -12, ll: 0.66, rl: 0.66 }, tracks: [
    Array.from({ length: 8 }, (_, i) => {
      const way = i < 4 ? -1 : 1, x = way < 0 ? 9.6 - 4.8 * i : 4.8 * (i - 4) - 9.6, look = [way, 0], mouth = i % 4 === 3 ? 'open' : null;
      return [
        [i, { x, by: 8, sq: 0.03, knee: 1, tilt: way * 5, look, mouth, lf: [8, 0], rf: [8, 0] }, 'hit'],
        [i + 0.14, { x, by: 11.2, sq: 0.05, knee: 1, cx: way * 1.6, yoke: way * -5, tilt: way * 7, look, mouth, lf: [9.6, 0], rf: [9.6, 0], ls: 1.6, rs: 1.6 }, 'out'],
        [i + 0.5, { x: x + way * 3.2, by: 6.4, knee: -0.6, tilt: way * -4, look, mouth, lf: [6.4, 0], rf: [6.4, 0] }, 'hit'],
        [i + 0.64, { x: x + way * 3.2, by: 8, knee: -0.6, cx: way * -1.6, yoke: way * 5, tilt: way * -5, look, mouth, lf: [8, 0], rf: [8, 0] }, 'out'],
      ];
    }).flat(),
  ] },
  hips: { name: '엉덩이춤', dance: true, bpm: 126, beats: 4, thumb: 0, base: { l: 46, r: 46, lb: -0.7, rb: -0.7, ll: 0.62, rl: 0.62, lf: [3.2, 0], rf: [3.2, 0] }, tracks: [[
    [0, hip, 'out'], [0.5, { ...hip, bx: -3.2, lean: 5 }], [1, hip, 'out'], [2, flip(hip), 'out'], [2.5, { ...flip(hip), bx: 3.2, lean: -5 }], [3, flip(hip), 'out'],
  ], LIGHT] },
  whirl: { name: '회오리춤', dance: true, bpm: 116, beats: 8, thumb: 2, tracks: [
    [[0, wind], [1, wind], [2, thrust, 'pop'], [3, { ...thrust, bx: 3.2, lean: 4, lf: [3.2, 0] }], [4, flip(wind)], [5, flip(wind)], [6, flip(thrust), 'pop'], [7, { ...flip(thrust), bx: -3.2, lean: -4, rf: [3.2, 0] }]],
    [...reel(0, 1.5), [2, { l: -66, r: 96, ll: 1, rl: 1 }, 'pop'], [3.5, { l: -66, r: 96, ll: 1, rl: 1 }], ...reel(4, 1.5), [6, { l: 96, r: -66, ll: 1, rl: 1 }, 'pop'], [7.5, { l: 96, r: -66, ll: 1, rl: 1 }]], LIGHT,
  ] },
  roll: { name: '실타래춤', dance: true, bpm: 128, beats: 8, thumb: 1, tracks: [
    [[0, { bx: -3.2, tilt: -6 }], [1, { bx: 3.2, tilt: 6 }], [2, { bx: -3.2, tilt: -6 }], [3, { bx: 3.2, tilt: 6 }], [4, { bx: -3.2, lean: 4, tilt: 6, look: [1, -1], mouth: 'open' }, 'pop'], [5, { bx: 3.2, lean: -4, tilt: -6 }, 'pop'], [6, { bx: -3.2, lean: 4, tilt: 6, look: [1, -1], mouth: 'open' }, 'pop'], [7, { bx: 3.2, lean: -4, tilt: -6 }, 'pop']],
    [...reel(0, 4), [4, { l: 36, r: 134 }, 'pop'], [5, { l: 36, r: -40 }, 'pop'], [6, { l: 36, r: 134 }, 'pop'], [7, { l: 36, r: -40 }, 'pop']], BOUNCE,
  ] },
  paws: { name: '고양이춤', dance: true, bpm: 130, beats: 4, thumb: 0, tracks: [[[0, paw, 'pop'], [1, flip(paw), 'pop'], [2, paw, 'pop'], [3, { ...flip(paw), eyes: 'joy' }, 'pop']], BOUNCE] },
  // 뻣뻣하게 주저앉았다가 곧게 솟구치기를 되풀이하고, 두 손을 비스듬히 올린 채 좌우로 번갈아 정확히 두 번씩 다리를 턴다
  piston: { name: '5기통춤', dance: true, bpm: 132, beats: 8, per: 27, thumb: 0.5, base: { joint: 1 }, tracks: [[
    ...[0, 1, 2, 3].flatMap((beat) => [
      [beat, { by: 9.6, sq: 0.08, l: -44, r: -44, ll: 0.74, rl: 0.74, lf: [6.4, 0], rf: [6.4, 0] }, 'hit'],
      [beat + 0.16, { by: 14.4, sq: 0.12, l: -40, r: -40, ll: 0.7, rl: 0.7, ls: 3.2, rs: 3.2, lf: [8, 0], rf: [8, 0] }, 'out'],
      [beat + 0.5, { y: -24, sq: -0.05, l: 10, r: 10, lf: [-3.2, 0], rf: [-3.2, 0], lt: -28, rt: -28, mouth: 'open' }, 'out'],
      [beat + 0.62, { y: -24, sq: -0.05, l: 10, r: 10, lf: [-3.2, 0], rf: [-3.2, 0], lt: -28, rt: -28, mouth: 'open' }],
    ]),
    ...[4, 5, 6, 7].flatMap((beat) => {
      const left = beat % 2 === 0, s = left ? 1 : -1, free = left ? 'lf' : 'rf', stand = left ? 'rf' : 'lf', toe = left ? 'lt' : 'rt';
      const hold = { by: 6.4, bx: s * 3.2, lean: s * 2, l: 128, r: 128, ll: 0.9, rl: 0.9, tilt: s * 7, look: [-s, 0], mouth: 'open', [stand]: [4.8, 0] };
      return [0, 0.5].flatMap((half) => [[beat + half, { ...hold, hip: s * 12, chest: s * -7, yoke: s * -9, [free]: [16, 4.8], [toe]: 20 }, half ? 'out' : 'hit'], [beat + half + 0.25, { ...hold, by: 8, hip: s * 2, chest: s * -2, yoke: s * 5, [free]: [-1.6, 3.2], [toe]: -10 }, 'out']]);
    }),
  ]] },
  shuttle: { name: '제기차기춤', dance: true, bpm: 122, beats: 4, thumb: 1, tracks: [[[0, { by: 3.2, l: 60, r: 60 }, 'in'], [1, tap, 'pop'], [2, { by: 3.2, l: 60, r: 60 }, 'in'], [3, { ...flip(tap), mouth: 'open' }, 'pop']]] },
  arrow: { name: '활쏘기춤', dance: true, bpm: 118, beats: 8, thumb: 1.5, base: { lf: [3.2, 0], rf: [3.2, 0] }, tracks: [[
    // 세 번에 나눠 쏜다
    [0, { ...draws, r: -62, rl: 1 }, 'pop'], [0.5, draws], ...[1, 2, 3].flatMap((beat) => [[beat, draws, 'out'], [beat + 0.5, shot, 'out']]),
    [4, { ...flip(draws), l: -62, ll: 1 }, 'pop'], [4.5, flip(draws)], ...[5, 6, 7].flatMap((beat) => [[beat, flip(draws), 'out'], [beat + 0.5, flip(shot), 'out']]),
  ], LIGHT] },
  twist: { name: '트위스트', dance: true, bpm: 144, beats: 8, thumb: 0, tracks: [
    // 엉덩이와 두 발은 같은 쪽으로, 두 팔은 반대쪽으로 간다
    { every: 1, keys: [[0, { bx: -4.8, lean: 8, tilt: -8, l: -30, r: 66, lf: [6.4, 0], rf: [-1.6, 0] }], [0.5, { bx: 4.8, lean: -8, tilt: 8, l: 66, r: -30, lf: [-1.6, 0], rf: [6.4, 0] }]] },
    [[0, { by: 0 }], [3, { by: 8, mouth: 'open' }], [4, { by: 8, mouth: 'open' }], [7, { by: 0 }]],
  ] },
  pinky: { name: '새끼손가락 마이크', dance: true, bpm: 138, beats: 4, thumb: 1, base: { r: -68, mouth: 'open' }, tracks: [
    [[0, { tilt: -8, look: [-1, 0], l: 96 }], [1, { tilt: 6, look: [1, 0], l: 130 }], [2, { tilt: -8, look: [-1, 0], l: 96 }], [3, { tilt: 6, look: [1, 0], l: 130, eyes: 'shut' }]],
    { every: 1, keys: [[0, { bx: -4.8, lean: -7 }, 'out'], [0.5, { bx: 4.8, lean: 7 }, 'out']] }, LIGHT, // 어깨를 거세게 흔든다
  ] },
  cuffs: { name: '수갑춤', dance: true, bpm: 128, beats: 8, thumb: 1, tracks: [[
    [0, tied, 'pop'], [1, flip(tied), 'pop'], [2, tied, 'pop'], [3, flip(tied), 'pop'], [4, { by: 4.8, sq: 0.06, l: -60, r: -60 }, 'in'], [5, freed, 'pop'], [6, { ...freed, tilt: 6 }], [7, { ...freed, tilt: -6 }],
  ], LIGHT] },
  knees: { name: '무릎 넣기춤', dance: true, bpm: 112, beats: 4, thumb: 0, base: { l: 6, r: 6 }, tracks: [[[0, dig, 'out'], [0.5, { by: 3.2 }], [1, flip(dig), 'out'], [1.5, { by: 3.2 }], [2, dig, 'out'], [2.5, { by: 3.2 }], [3, { ...flip(dig), mouth: 'open' }, 'out'], [3.5, { by: 3.2 }]]] },
  scrub: { name: '때밀이춤', dance: true, bpm: 120, beats: 4, thumb: 0, base: { lf: [3.2, 0], rf: [3.2, 0] }, tracks: [[[0, scrub, 'out'], [1, scrubUp, 'out'], [2, scrub, 'out'], [3, { ...scrubUp, mouth: 'open' }, 'out']]] },
  circles: { name: '흐느적 손돌리기', dance: true, bpm: 96, beats: 4, thumb: 0.5, tracks: [{ every: 2, keys: circles }, [[0, { bx: -3.2, tilt: -6, look: [-1, 0] }], [2, { bx: 3.2, tilt: 6, look: [1, 0], mouth: 'open' }]], LIGHT] },
  drum: { name: '주먹 콩콩춤', dance: true, bpm: 120, beats: 4, thumb: 0, base: { lb: -0.5, rb: -0.5, ll: 0.8, rl: 0.8 }, tracks: [
    { every: 1, keys: [[0, { l: -62, r: -28 }, 'out'], [0.5, { l: -28, r: -62 }, 'out']] },
    [[0, { bx: -4.8, lf: [0, 6.4], tilt: -5, look: [-1, 1] }, 'pop'], [1, { bx: 4.8, rf: [0, 6.4], tilt: 5, look: [1, 1] }, 'pop'], [2, { bx: -4.8, lf: [0, 6.4], tilt: -5, look: [-1, 1] }, 'pop'], [3, { bx: 4.8, rf: [0, 6.4], tilt: 5, look: [1, 1], mouth: 'open' }, 'pop']], LIGHT,
  ] },
  paddle: { name: '허우적춤', dance: true, bpm: 122, beats: 8, thumb: 0, tracks: [[
    // 두 팔을 번갈아 허우적대다가 손날로 허공을 가르고 고개를 젖힌다
    ...[0, 1, 2, 3, 4, 5].map((beat) => [beat, beat % 2 ? { l: 40, ll: 0.6, r: 112, tilt: 4, lean: 3, look: [0, -1], mouth: 'oh' } : { l: 112, r: 40, rl: 0.6, tilt: -4, lean: -3, look: [0, -1], mouth: 'oh' }]),
    [6, { l: 22, r: 138, bx: -3.2, look: [1, -1] }, 'pop'], [7, { l: 22, r: -62, bx: 3.2, lean: -5, tilt: -14, look: [-1, 0], mouth: 'open' }, 'pop'],
  ], BOUNCE] },
  swish: { name: '고개 홱홱춤', dance: true, bpm: 108, beats: 4, thumb: 0, tracks: [[[0, swish, 'pop'], [0.5, flip(swish), 'pop'], [1, swish, 'pop'], [2, flip(swish), 'pop'], [2.5, swish, 'pop'], [3, { ...flip(swish), mouth: 'open' }, 'pop']], LIGHT] },
  stagger: { name: '이판사판춤', dance: true, bpm: 116, beats: 8, thumb: 0, tracks: [[
    [0, stagger], [1, { x: -1.6, by: 4.8, lean: 4, tilt: 8, l: 30, r: 48 }], [2, flip(stagger)], [3, { x: 3.2, by: 6.4, lean: -5, tilt: -10, l: 70, r: 12 }],
    [4, { ...flip(stagger), x: 4.8, lean: 10 }], [5, { by: 3.2, lean: -4, tilt: 9, l: 12, r: 62 }], [6, { ...stagger, x: -4.8, lean: -10 }], [7, { x: -3.2, by: 6.4, lean: 5, tilt: -8, l: 40, r: 40 }],
  ]] },
  slap: { name: '허벅지 탁탁춤', dance: true, bpm: 124, beats: 8, thumb: 1, tracks: [
    // 뻣뻣하게 좌우로 흔들며 허벅지를 두드리고, 가끔 한쪽 다리를 든다
    { every: 1, keys: [[0, slap, 'in'], [0.5, spread, 'out']] },
    [[0, { bx: -6.4, lean: -6 }], [1, { bx: 6.4, lean: 6 }], [2, { bx: -6.4, lean: -6 }], [3, { bx: 4.8, lean: 8, lf: [9.6, 9.6], mouth: 'open' }, 'pop'], [4, { bx: 6.4, lean: 6 }], [5, { bx: -6.4, lean: -6 }], [6, { bx: 6.4, lean: 6 }], [7, { bx: -4.8, lean: -8, rf: [9.6, 9.6], mouth: 'open' }, 'pop']],
  ] },
  touch: { name: '손 짚기춤', dance: true, bpm: 103, beats: 8, thumb: 3, tracks: [[
    // 팔 뻗기, 어깨, 머리, 허리를 한 손씩 차례로 짚고 엉덩이를 흔든다
    [0, { r: 88, look: [1, 0] }, 'pop'], [0.5, { r: 88, l: 88 }, 'pop'], [1.5, { r: 88, l: 88 }], [2, { r: -70, l: 88, look: [-1, 0] }, 'pop'], [2.5, { r: -70, l: -70 }, 'pop'], [3.5, { r: -70, l: -70 }],
    [4, { r: 140, rl: 0.75, l: -70, look: [1, 0] }, 'pop'], [4.5, { r: 140, rl: 0.75, l: 140, ll: 0.75 }, 'pop'], [5.5, { r: 140, rl: 0.75, l: 140, ll: 0.75, mouth: 'open' }],
    [6, { ...waist, bx: -6.4, lean: 8, tilt: -6 }, 'pop'], [6.5, { ...waist, bx: 6.4, lean: -8, tilt: 6 }], [7, { ...waist, bx: -6.4, lean: 8, tilt: -6 }], [7.5, { ...waist, bx: 6.4, lean: -8, tilt: 6, mouth: 'open' }],
  ], LIGHT] },
  // 도도하게 턱을 들고 팔짱을 낀 채 골반만 좌우로 크게 민다. 어깨는 거의 그대로 두고, 한쪽에서 한 번 더 누른다
  haughty: { name: '시건방춤', dance: true, bpm: 126, beats: 4, per: 28, thumb: 0.9, base: { joint: 1, l: -68, r: -56, ll: 0.94, rl: 0.94, lf: [8, 0], rf: [8, 0], eyes: 'shut', ls: 1.6, rs: 1.6 }, tracks: [[0, 2].flatMap((beat) => {
    const push = { bx: -8, by: 3.2, hip: 13, lean: -5, chest: 5, cx: 1.6, yoke: -2, tilt: 5, look: [1, -1], rt: 0 }, deep = { ...push, bx: -11.2, by: 4.8, hip: 18, lean: -6, chest: 9, cx: 3.2, yoke: -4, tilt: 4, rs: 3.2 }, ease = { ...push, bx: -6.4, by: 1.6, hip: 9, chest: 3, cx: 1.6, yoke: 0 }, turn = beat ? flip : (pose) => pose;
    return [[beat + 0.55, turn(push), 'smooth'], [beat + 0.8, turn(deep), 'out'], [beat + 1.15, turn(ease), 'smooth'], [beat + 1.5, turn(deep), 'smooth']];
  })] },
  shuffle: { name: '셔플댄스', dance: true, bpm: 130, beats: 4, thumb: 0, tracks: [[
    [0, run, 'out'], [0.5, { by: 3.2, lf: [-3.2, 0], rf: [6.4, 0], l: 22, r: 22 }, 'out'], [1, flip(run), 'out'], [1.5, { by: 3.2, rf: [-3.2, 0], lf: [6.4, 0], l: 22, r: 22 }, 'out'],
    [2, { ...run, mouth: 'open' }, 'out'], [2.5, { by: 3.2, lf: [-3.2, 0], rf: [6.4, 0], mouth: 'open' }, 'out'], [3, { ...flip(run), mouth: 'open' }, 'out'], [3.5, { by: 3.2, rf: [-3.2, 0], lf: [6.4, 0] }, 'out'],
  ]] },
  sweep: { name: '크게 휘두르기', dance: true, bpm: 120, beats: 8, thumb: 4, tracks: [[
    // 두 손을 뻗어 가슴으로 끌어온 뒤, 위로 두 번 좌우로 두 번 휘두른다
    [0, { l: 88, r: 88, look: [0, -1] }], [1, { l: 88, r: 88 }], [2, gather, 'out'], [3, gather], [4, high, 'pop'], [4.5, { ...gather, by: 3.2 }, 'in'], [5, high, 'pop'], [6, sweep, 'pop'], [7, flip(sweep), 'pop'],
  ]] },
  yeye: { name: '예예춤', dance: true, bpm: 130, beats: 4, thumb: 0, tracks: [
    { every: 0.5, keys: [[0, { l: 118, r: 138 }], [0.25, { l: 138, r: 118 }]] }, [[0, { bx: -4.8, tilt: -8, look: [-1, 0], mouth: 'open' }], [1, { bx: 4.8, tilt: 8, look: [1, 0], mouth: 'open' }], [2, { bx: -4.8, tilt: -8, look: [-1, 0], mouth: 'open' }], [3, { bx: 4.8, tilt: 8, look: [1, 0], mouth: 'open', eyes: 'joy' }]], BOUNCE,
  ] },
  knock: { name: '무릎 맞대기춤', dance: true, bpm: 92, beats: 8, thumb: 6, tracks: [[
    // 손바닥을 엇갈려 흔들고, 엄지를 어깨 뒤로 넘기고, 두 팔을 감아올린 뒤, 머리에 손을 대고 무릎을 부딪는다
    [0, { l: -30, r: -60 }], [0.5, { l: -60, r: -30 }], [1, { l: -30, r: -60 }], [1.5, { l: -60, r: -30 }], [2, { r: 134, l: 22, rl: 0.8, tilt: 6, look: [1, 0] }, 'pop'], [2.5, { r: 104, rl: 0.8, l: 22, tilt: 6, look: [1, 0] }], [3, { r: 134, rl: 0.8, l: 22, tilt: 6, look: [1, 0] }], [3.5, { r: 104, rl: 0.8, l: 22, tilt: 6, look: [1, 0] }],
    ...reel(4, 2).map(([beat, pose, ease]) => [beat, { ...pose, sq: 0.05 - (beat - 4) * 0.05, by: 4.8 - (beat - 4) * 2.4 }, ease]),
    ...[6, 6.5, 7, 7.5].map((beat, i) => [beat, { l: 140, r: 140, ll: 0.75, rl: 0.75, by: 4.8, lf: i % 2 ? [6.4, 0] : [-4.8, 0], rf: i % 2 ? [6.4, 0] : [-4.8, 0], mouth: 'open' }, 'out']),
  ]] },
};

const cache = new Map(), dot = (v) => Math.round(v / 1.6) * 1.6;
// 한 줄에서 박자 t의 값. 그 줄이 적은 값만 돌려준다
function read({ keys, every }, length, t, base) {
  const span = every ?? length, time = t % span, names = new Set(keys.flatMap(([, pose]) => Object.keys(pose)));
  let i = -1;
  keys.forEach(([beat], k) => { if (beat <= time) i = k; });
  const from = keys.at(i), to = keys[(i + 1) % keys.length], start = i < 0 ? from[0] - span : from[0], end = i + 1 < keys.length ? to[0] : to[0] + span;
  const e = EASE[to[2] ?? 'smooth'](end > start ? (time - start) / (end - start) : 0), a = { ...base, ...from[1] }, b = { ...base, ...to[1] }, out = {};
  for (const key of names) out[key] = Array.isArray(base[key]) ? a[key].map((v, n) => v + (b[key][n] - v) * e) : typeof base[key] === 'number' ? a[key] + (b[key] - a[key]) * e : a[key];
  return out;
}
// 한 동작을 이루는 자세들. 도트가 흔들리지 않게 자리는 한 칸씩, 각도는 1도씩 끊는다.
// sway·air는 머리카락이나 귀처럼 달린 것이 몸보다 한 박자 늦게 따라오는 정도다
export function sample(id) { if (!cache.has(id)) cache.set(id, sampleOf(MOVES[id])); return cache.get(id); }
export function sampleOf(move) {
  const per = move.per ?? 4, base = { ...REST, ...move.base }, poses = [];
  for (let i = 0; i < move.beats * per; i++) {
    const pose = structuredClone(base);
    for (const raw of move.tracks) {
      const track = Array.isArray(raw) ? { keys: raw } : raw;
      for (const [key, v] of Object.entries(read(track, move.beats, i / per, track.add ? ZERO : base))) {
        if (!track.add) pose[key] = v; else if (Array.isArray(v)) pose[key] = pose[key].map((x, n) => x + v[n]); else if (typeof v === 'number') pose[key] += v;
      }
    }
    poses.push(pose);
  }
  let turn = poses[0].tilt, height = poses[0].y;
  const late = 1 - 0.5 ** (4 / per); // 한 박자를 몇 장으로 나누든 같은 시간만큼 늦게 따라온다
  for (let lap = 0; lap < 3; lap++) for (const p of poses) {
    const goal = p.tilt + p.lean, h = p.y + p.by;
    turn += (goal - turn) * late; height += (h - height) * late;
    p.sway = Math.round(Math.max(-16, Math.min(16, turn - goal))); p.air = dot(Math.max(-8, Math.min(8, height - h)));
  }
  for (const p of poses) {
    for (const key of ['x', 'y', 'bx', 'by', 'cx']) p[key] = dot(p[key]);
    for (const key of ['lean', 'tilt', 'hip', 'chest', 'yoke', 'l', 'r', 'lt', 'rt']) p[key] = Math.round(p[key]);
    for (const key of ['sq', 'lb', 'rb', 'll', 'rl', 'knee']) p[key] = Math.round(p[key] * 100) / 100;
    p.look = p.look.map(Math.round); p.ls = dot(p.ls); p.rs = dot(p.rs); p.lf = p.lf.map(dot); p.rf = p.rf.map(dot);
  }
  return poses;
}
