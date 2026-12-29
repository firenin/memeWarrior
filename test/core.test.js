import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as core from '../core.js';

const { cards } = JSON.parse(readFileSync(new URL('../data/memes.json', import.meta.url), 'utf8'));

test('카드 데이터가 빠짐없이 채워져 있다', () => {
  for (const r of core.RANKS) assert.ok(cards.some((c) => c.rank === r), r);
  assert.equal(new Set(cards.map((c) => c.id)).size, cards.length);
  for (const c of cards) {
    assert.ok(c.name && c.about && c.credit && core.RANKS.includes(c.rank), c.id);
    assert.match(c.peak, /^\d{4}-\d{2}$/);
    assert.match(c.video, /^[\w-]{11}$/);
    assert.ok(c.vertical || (c.focus >= 0 && c.focus <= 100), c.id);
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

test('뽑은 카드가 쌓이고 원본 저장 데이터는 바뀌지 않는다', () => {
  const before = core.emptySave();
  const first = core.pull(before, cards, () => 0);
  const second = core.pull(first.save, cards, () => 0);
  assert.deepEqual([first.isNew, second.isNew], [true, false]);
  assert.equal(second.save.owned[second.card.id], 2);
  assert.equal(second.save.pulls, 2);
  assert.deepEqual(before, core.emptySave());
});

test('오늘의 카드는 한국 자정에 바뀌고 같은 날에는 같다', () => {
  assert.equal(core.kstDate(Date.UTC(2026, 11, 28, 14, 59)), '2026-12-28');
  assert.equal(core.kstDate(Date.UTC(2026, 11, 28, 15, 0)), '2026-12-29');
  assert.equal(core.dailyCard(cards, '2026-12-28'), core.dailyCard(cards, '2026-12-28'));
  const month = Array.from({ length: 31 }, (_, i) => core.dailyCard(cards, `2026-12-${String(i + 1).padStart(2, '0')}`).id);
  assert.ok(new Set(month).size >= 8);
});

test('깨진 저장 데이터에서도 시작할 수 있다', () => {
  for (const text of [null, '', '{', 'null', '[]', '{"v":4}']) assert.deepEqual(core.parseSave(text, cards), core.emptySave());
  const save = core.parseSave('{"v":1,"owned":{"santa":2,"없는카드":3,"bestie":-1},"shards":"x"}', cards);
  assert.deepEqual(save.owned, { santa: 2 });
  assert.equal(save.pulls, 0);
});
