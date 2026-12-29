import test from 'node:test';
import assert from 'node:assert/strict';
import { parseReport, summarize } from '../stats-core.js';

const ids = ['a', 'b'];
const ok = { pulled: { a: 3 }, owners: ['a', 'b'], player: true };

test('올바른 기록을 카드별 합계로 바꾼다', () => {
  assert.deepEqual(parseReport(ok, ids), [{ id: 'a', pulls: 3, owners: 1 }, { id: 'b', pulls: 0, owners: 1 }, { id: '_players', pulls: 0, owners: 1 }]);
});

test('잘못되거나 부풀린 기록은 거절한다', () => {
  for (const bad of [null, [], {}, { ...ok, pulled: { a: 11 } }, { ...ok, pulled: { a: 6, b: 5 } }, { ...ok, pulled: { a: -1 } }, { ...ok, pulled: { a: 1.5 } },
    { ...ok, pulled: { x: 1 } }, { ...ok, pulled: { _players: 1 } }, { ...ok, owners: ['a', 'a'] }, { ...ok, owners: ['_players'] }, { ...ok, owners: 'a' }, { ...ok, player: 1 },
    { pulled: {}, owners: [], player: false }]) assert.equal(parseReport(bad, ids), null, JSON.stringify(bad));
});

test('요약은 없는 카드를 0으로 채운다', () => {
  assert.deepEqual(summarize([{ id: 'a', pulls: 4, owners: 2 }, { id: '_players', pulls: 0, owners: 3 }], ids),
    { players: 3, pulls: 4, cards: [{ id: 'a', pulls: 4, owners: 2 }, { id: 'b', pulls: 0, owners: 0 }] });
});
