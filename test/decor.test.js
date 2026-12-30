import test from 'node:test';
import assert from 'node:assert/strict';
import { DECOR } from '../games/song/decor.js';

const { FLOOR, WALL, EMPTY, fit, locate, check, layers, base, art, pointOf, lift } = DECOR;

test('모든 가구는 방 어디로 끌어도 방 안에 놓이고 저장할 수 있다', () => {
  for (const id of [...Object.keys(FLOOR), ...Object.keys(WALL)]) for (const side of [0, 1]) for (const [x, y] of [[-500, -500], [150, 90], [18, 145], [282, 145], [150, 196], [900, 40], [60, 160]]) {
    const item = [id, ...locate(id, x, y, side)];
    assert.ok(check({ ...EMPTY, items: [item] }), `${item}`);
    assert.deepEqual(fit(...item), item.slice(1));
  }
});

test('놓은 자리를 다시 집으면 같은 자리로 돌아온다', () => {
  for (const item of [['cat', 60, 80, 0], ['sofa', 40, 60, 1], ['clock', 50, 40, 0], ['clock', 50, 40, 1]]) assert.deepEqual(locate(item[0], ...pointOf(...item), item[3]), item.slice(1));
});

test('작은 물건은 탁자 위로 올라가고, 물건은 모두 그려진다', () => {
  const table = ['table', 60, 60, 0], items = [['cake', 60, 60, 0], table, ['cake', 110, 20, 0], ['poster', 40, 40, 1], ['rug', 60, 60, 0]];
  assert.equal(lift(items[0], items), FLOOR.table.top);
  assert.equal(lift(items[2], items), 0);
  const order = layers({ ...EMPTY, items }).map((o) => String(o.i));
  assert.deepEqual([...order].sort(), ['0', '1', '2', '3', '4', 'me']);
  assert.deepEqual(order.slice(0, 2), ['3', '4']); // 벽, 깔개, 나머지 차례
  assert.ok(order.indexOf('1') < order.indexOf('0'));
});

test('모든 가구와 방 색의 그림에 빠진 값이 없다', () => {
  const broken = /undefined|NaN|null/;
  for (const id of [...Object.keys(FLOOR), ...Object.keys(WALL)]) for (const side of [0, 1]) assert.doesNotMatch(art(id, side), broken, id);
  for (let i = 0; i < DECOR.COLORS.wall.length; i++) assert.doesNotMatch(base({ ...EMPTY, wall: i, floor: i % DECOR.COLORS.floor.length, curtain: i % DECOR.COLORS.curtain.length, view: i % DECOR.VIEWS.length }), broken);
});

test('놀러 온 캐릭터는 가구와 주인을 피해 방 안에 선다', () => {
  const room = { ...DECOR.EMPTY, items: [['sofa', 40, 60, 0], ['rug', 85, 90, 0]] }, spots = DECOR.seats(room, Array(8).fill(null));
  assert.equal(spots.length, 8);
  assert.equal(new Set(spots.map(String)).size, 8);
  for (const [a, b] of spots) { assert.ok(a >= 5 && a <= 125 && b >= 5 && b <= 125); assert.ok(Math.abs(a - 40) >= 29 || Math.abs(b - 60) >= 13); assert.ok(Math.hypot(a - 85, b - 100) > 12); }
  assert.deepEqual(DECOR.seats(room, [null, null, null]), spots.slice(0, 3)); // 새 친구가 와도 먼저 온 친구는 그대로 있다
  assert.deepEqual(DECOR.layers(room, [null, [20, 20]]).filter((o) => o.id === 'me').map((o) => o.i).sort(), ['guest0', 'guest1', 'me']);
  assert.deepEqual(DECOR.seats(room, [null, [20, 20]])[1], [20, 20]); // 주인이 정한 자리는 그대로
});
