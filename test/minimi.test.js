import test from 'node:test';
import assert from 'node:assert/strict';
import { MINIMI } from '../games/song/minimi.js';
import { MOVES, REST, flip, sample } from '../games/song/moves.js';

const { PARTS, COLORS, EMPTY, BOSS, check, read, draw, play, still } = MINIMI, broken = /undefined|NaN|null|@|Infinity/;

test('모든 물건과 색은 저장할 수 있고 빠진 값 없이 그려진다', () => {
  for (const [key, { items, colors }] of Object.entries(PARTS)) {
    for (const id of Object.keys(items)) { const me = { ...EMPTY, [key]: id }; assert.deepEqual(check(me), me); assert.doesNotMatch(draw(me), broken, `${key} ${id}`); }
    if (colors) {
      COLORS[colors].forEach((_, i) => assert.ok(check({ ...EMPTY, [`${key}Color`]: i })));
      const own = { ...EMPTY, skin: '#00ff88', [`${key}Color`]: '#0a1b2c' };
      assert.deepEqual(check(own), own); assert.doesNotMatch(draw(own), broken); assert.match(draw(own), /#00ff88/);
      for (const bad of ['red', '#fff', '#0A1B2C', '#0a1b2c"/><script>', '#0a1b2c\n', ['#0a1b2c'], -1, 99]) assert.equal(check({ ...EMPTY, [`${key}Color`]: bad }), null);
    }
    assert.equal(check({ ...EMPTY, [key]: 'nope' }), null);
    assert.equal(check({ ...EMPTY, [key]: 0 }), null);
  }
  assert.deepEqual(check(BOSS), BOSS);
  assert.equal(check({ ...EMPTY, dance: 'rest' }), null); // 쉬는 모습은 고르는 춤이 아니다
});

test('모든 동작은 어떤 옷을 입어도 빠진 값 없이 그려지고, 팔은 늘어나지 않는다', () => {
  const looks = [EMPTY, BOSS, { ...EMPTY, hair: 'twin', hat: 'bunnyhood', top: 'bunnypj', bottom: 'wide', hand: 'balloon', back: 'cape' }, { ...EMPTY, top: 'jersey', bottom: 'shorts', hat: 'bunnyband', hair: 'pony', back: 'angel' }];
  for (const [id, move] of Object.entries(MOVES)) {
    const poses = sample(id);
    assert.equal(poses.length, move.beats * (move.per ?? 4), id);
    for (const pose of poses) { assert.ok(pose.ll <= 1 && pose.rl <= 1 && pose.l <= 140 && pose.r <= 140, `${id} 팔`); for (const me of looks) assert.doesNotMatch(draw(me, pose), broken, id); }
    const { step, frames } = play(EMPTY, id);
    assert.ok(step >= 16 && frames.length === poses.length);
    if (move.dance) assert.doesNotMatch(still(EMPTY, id), broken);
  }
});

test('좌우를 뒤집은 자세는 팔과 발, 기울기가 반대가 된다', () => {
  assert.deepEqual(flip({ r: 130, lb: -0.6, lean: 4, look: [1, -1], lf: [0, 3.2], mouth: 'open' }), { l: 130, rb: -0.6, lean: -4, look: [-1, -1], rf: [0, 3.2], mouth: 'open' });
  assert.deepEqual(draw(EMPTY), draw(EMPTY, REST));
});

test('나중에 생긴 부위가 없는 옛 저장 값도 입은 옷을 잃지 않는다', () => {
  const { dance, ...old } = { ...EMPTY, top: 'hoodie' };
  assert.deepEqual(read(JSON.stringify(old)), { ...EMPTY, top: 'hoodie' });
  assert.deepEqual(read('깨진 값'), EMPTY);
  assert.deepEqual(read(JSON.stringify({ ...EMPTY, hair: 3 })), EMPTY);
});
