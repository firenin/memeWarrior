import test from 'node:test';
import assert from 'node:assert/strict';
import { problems } from '../tools/guard.mjs';

const card = (id, no, rank = 'N', history = [{ date: '2026-12-29', rank }]) => ({ id, no, rank, name: id, about: '설명', history });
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
