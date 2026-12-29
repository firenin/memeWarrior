import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as core from '../core.js';

const { cards } = JSON.parse(readFileSync(new URL('../data/memes.json', import.meta.url), 'utf8'));

test('카드 데이터가 빠짐없이 채워져 있다', () => {
  for (const r of core.RANKS) assert.ok(cards.some((c) => c.rank === r), r);
  assert.equal(new Set(cards.map((c) => c.id)).size, cards.length);
  assert.equal(new Set(cards.map((c) => c.video)).size, cards.length);
  for (const c of cards) {
    assert.ok(c.name && c.about && c.credit && core.RANKS.includes(c.rank), c.id);
    assert.match(c.peak, /^\d{4}-\d{2}$/);
    assert.match(c.video, /^[\w-]{11}$/);
    assert.ok(c.vertical || (c.focus >= 0 && c.focus <= 100), c.id);
    if (c.animation) assert.ok(c.rank === 'SSR' && /^https:\/\/media1\.tenor\.com\/.+\.gif$/.test(c.animation) && c.animationCredit && c.animationSource, c.id);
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

test('닉네임과 조사', () => {
  assert.deepEqual([' 홍길동 ', 'a', 'ㅋㅋ_1'].map(core.cleanNick), ['홍길동', 'a', 'ㅋㅋ_1']);
  assert.deepEqual(['산타 카리나', '거제시장', 'BAD'].map(core.withObject), ['산타 카리나를', '거제시장을', 'BAD을(를)']);
});
