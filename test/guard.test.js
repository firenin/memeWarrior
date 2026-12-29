import test from 'node:test';
import assert from 'node:assert/strict';
import { problems } from '../tools/guard.mjs';

const card = (id, no, rank = 'N', history = [{ date: '2026-12-29', rank }]) => ({ id, no, rank, name: id, about: '설명', video: 'abcdefghijk', history });
const base = [card('a', 1, 'SR'), card('b', 2)];

test('자동 업데이트는 카드 추가와 한 단계 티어 변경만 할 수 있다', () => {
  const up = card('b', 2, 'R', [{ date: '2026-12-29', rank: 'N' }, { date: '2027-01-08', rank: 'R' }]);
  assert.deepEqual(problems(base, base), []);
  assert.deepEqual(problems(base, [base[0], up, card('c', 3)]), []);
  assert.equal(problems(base, [base[0]]).length, 1); // 삭제
  assert.equal(problems(base, [{ ...base[0], name: 'x' }, base[1]]).length, 1); // 이름 변경
  assert.equal(problems(base, [base[0], card('b', 2, 'SR', [{ date: '2026-12-29', rank: 'N' }, { date: '2027-01-08', rank: 'SR' }])]).length, 1); // 두 단계
  assert.equal(problems(base, [base[0], { ...up, history: up.history.slice(1) }]).length, 1); // 지난 기록 삭제
  assert.equal(problems(base, [...base, ...[3, 4, 5, 6].map((n) => card(`c${n}`, n))]).length, 1); // 너무 많음
  assert.equal(problems(base, [...base, { ...card('c', 3), about: 'https://x' }]).length, 1);
});

test('움짤 게임은 Tenor 움짤과 성인만, 노래 게임은 유튜브 영상만 받는다', () => {
  const add = (game, extra) => problems([], [{ ...card('a', 1), by: '사람', ...extra }], game).length;
  const gif = { gif: 'https://media1.tenor.com/m/x/a-b.gif', tiny: 'https://media.tenor.com/x/a.gif', source: 'https://tenor.com/view/a-gif-1', focus: '50% 20%', birth: 1990 };
  assert.equal(add('gif', gif), 0);
  for (const bad of [{ gif: 'https://evil.test/a.gif' }, { tiny: 'https://media.tenor.com.evil.test/a.gif' }, { source: 'javascript:alert(1)' }, { birth: new Date().getFullYear() - 19 }, { birth: undefined }, { rank: 'SSR' }, { focus: '1' }, { by: '<b>' }]) assert.equal(add('gif', { ...gif, ...bad }), 1, JSON.stringify(bad));
  assert.equal(problems([{ ...card('a', 1), ...gif, by: '사람' }], [{ ...card('a', 1), ...gif, by: '사람' }, { ...card('b', 2), ...gif, by: '사람' }], 'gif').length, 1); // 같은 사람
  assert.equal(add('song', { rank: 'D', year: 2003, focus: 50 }), 0);
  for (const bad of [{ year: 2020 }, { video: 'x' }, { rank: 'S' }, { rank: 'R' }]) assert.equal(add('song', { rank: 'D', year: 2003, focus: 50, ...bad }), 1, JSON.stringify(bad));
  const old = { ...card('a', 1), by: '가수', year: 2003, focus: 50 };
  assert.equal(problems([old], [{ ...old, about: '바뀐 설명' }], 'song').length, 1);
});
