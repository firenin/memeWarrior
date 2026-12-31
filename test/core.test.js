import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as core from '../core.js';

const { cards } = JSON.parse(readFileSync(new URL('../data/memes.json', import.meta.url), 'utf8'));

test('카드 데이터가 빠짐없이 채워져 있다', () => {
  for (const r of core.RANKS) assert.ok(cards.some((c) => c.rank === r), r);
  assert.equal(new Set(cards.map((c) => c.id)).size, cards.length);
  assert.equal(new Set(cards.map((c) => c.video)).size, cards.length);
  assert.deepEqual(cards.map((c) => c.no).sort((a, b) => a - b), cards.map((_, i) => i + 1), '번호는 1부터 빠짐없이');
  for (const c of cards) {
    assert.ok(c.name && c.about && c.credit && core.RANKS.includes(c.rank), c.id);
    assert.match(c.peak, /^\d{4}-\d{2}$/);
    assert.equal(c.history.at(-1).rank, c.rank, `${c.id}: 지금 등급은 마지막 기록과 같아야 한다`);
    c.history.forEach((h, i) => {
      assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(h.date) && core.RANKS.includes(h.rank), c.id);
      if (i) assert.ok(h.date > c.history[i - 1].date && h.rank !== c.history[i - 1].rank, `${c.id}: 기록 순서`);
    });
    assert.ok(c.slot === undefined || core.SLOTS.includes(c.slot), c.id);
    assert.match(c.video, /^[\w-]{11}$/);
    assert.ok(c.vertical || (c.focus >= 0 && c.focus <= 100), c.id);
    if (c.rank === 'SSR') assert.ok(c.animation, `${c.id}: SSR은 움짤이 필요하다`);
    if (c.animation) assert.ok(/^https:\/\/media1\.tenor\.com\/.+\.gif$/.test(c.animation) && c.animationCredit && c.animationSource, c.id);
  }
});

test('확률 합계는 100이고 등급 경계가 맞다', () => {
  assert.equal(Object.values(core.RATES).reduce((a, b) => a + b), 100);
  for (const [roll, rank] of [[0, 'N'], [0.549, 'N'], [0.551, 'R'], [0.849, 'R'], [0.851, 'SR'], [0.969, 'SR'], [0.971, 'SSR'], [0.9999, 'SSR']]) {
    assert.equal(core.draw(cards, () => roll).rank, rank);
  }
});

test('실제 뽑기 분포가 표시 확률과 맞다', () => {
  let seed = 1;
  const rng = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32; };
  const seen = { N: 0, R: 0, SR: 0, SSR: 0 };
  for (let i = 0; i < 100000; i++) seen[core.draw(cards, rng).rank]++;
  for (const r of core.RANKS) assert.ok(Math.abs(seen[r] / 1000 - core.RATES[r]) < 0.6, `${r} ${seen[r]}`);
});

test('조사', () => {
  assert.deepEqual(['산타 카리나', '거제시장', 'BAD'].map(core.withObject), ['산타 카리나를', '거제시장을', 'BAD을(를)']);
  assert.deepEqual(['솔솔', '민지', 'qwe', 'tom', '친구10', '친구2'].map(core.withSubject), ['솔솔이', '민지가', 'qwe가', 'tom이', '친구10이', '친구2가']);
});

test('티어 기록과 목록 버전', () => {
  const history = [{ date: '2026-12-29', rank: 'SSR' }, { date: '2027-01-05', rank: 'SR' }, { date: '2027-02-01', rank: 'SSR' }];
  assert.deepEqual(core.tierHistory({ history }).map((h) => `${h.when} ${h.rank}`), ['2026년 12월 SSR', '2027년 1월 SR', '2027년 2월 SSR']);
  assert.equal(core.tierHistory({ history: [...history, { date: '2027-02-20', rank: 'R' }] })[2].when, '2027년 2월 1일');
  assert.notEqual(core.versionOf([{ id: 'a', rank: 'N' }]), core.versionOf([{ id: 'a', rank: 'R' }]));
});

test('최근 추가된 카드가 먼저 온다', () => {
  assert.deepEqual([0, 5, 6, 12, 17, 18, 23].map(core.slotOf), ['자정', '자정', '새벽', '정오', '정오', '저녁', '저녁']);
  const card = (no, date) => ({ no, history: [{ date }, { date: '2027-05-05' }] });
  assert.deepEqual(core.recentCards([card(1, '2026-12-29'), card(3, '2027-01-01'), card(2, '2026-12-29')], 2).map((c) => c.no), [3, 2]);
});

test('최근 티어 변경은 곡마다 실제 변경 한 건만, 날짜와 시각 순서로 보여 준다', () => {
  const history = (rank, time, date = '2026-12-31') => ({ rank, time, date });
  const cards = [
    { id: 'unchanged', no: 9, history: [history('C', '0시'), history('C', '12시')] },
    { id: 'twice', no: 1, history: [history('C', '0시'), history('B', '9시'), history('A', '12시')] },
    { id: 'morning', no: 2, history: [history('B', '0시'), history('C', '9시')] },
    { id: 'yesterday', no: 3, history: [history('C', '0시', '2026-12-29'), history('B', '23시', '2026-12-30')] },
    { id: 'new', no: 10, history: [history('S', '15시')] },
  ];
  const changes = core.recentTierChanges(cards);
  assert.deepEqual(changes.map(({ card, from, rank }) => [card.id, from, rank]), [['twice', 'B', 'A'], ['morning', 'B', 'C'], ['yesterday', 'C', 'B']]);
  assert.equal(core.recentTierChanges(cards, 1).length, 1);
  assert.deepEqual(core.recentTierChanges([]), []);
  assert.equal(cards[1].history.length, 3);
});
