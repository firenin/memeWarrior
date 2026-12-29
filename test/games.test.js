import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import * as core from '../core.js';

for (const [key, media] of [['gif', 'gif'], ['song', 'video']]) {
  const file = new URL(`../games/${key}/memes.json`, import.meta.url);
  test(`${key} 게임의 카드가 빠짐없이 채워져 있다`, { skip: !existsSync(file) }, async () => {
    const { cards } = JSON.parse(readFileSync(file, 'utf8'));
    const { GAME } = await import(`../games/${key}/game.js`);
    const { RATES } = await import(key === 'song' ? '../games/song/rates.js' : '../rates.js');
    for (const r of Object.keys(RATES)) assert.ok(cards.some((c) => c.rank === r), r);
    for (const field of ['id', media]) assert.equal(new Set(cards.map((c) => c[field])).size, cards.length, field);
    assert.deepEqual(cards.map((c) => c.no).sort((a, b) => a - b), cards.map((_, i) => i + 1));
    for (const c of cards) {
      assert.ok(c.name && c.by && c.about && c.credit && c.history.at(-1).rank === c.rank, c.id);
      for (const small of [true, false]) assert.ok(GAME.photos(c, { small }).every((p) => /^https:\/\/(media\d*\.tenor\.com|i\.ytimg\.com)\//.test(p.src) && p.focus), c.id);
      assert.match(GAME.link(c)[1], /^https:\/\/(tenor\.com|www\.youtube\.com)\//);
      assert.ok(GAME.credits(c).every((x) => x.text) && GAME.line(c) && GAME.alt(c));
    }
  });
}
