import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { RATES } from '../core.js';

test('송워리어는 별도 확률로 뽑고 기본 게임 확률과 최고 등급 보장은 유지한다', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'song-rates-'));
  try {
    cpSync(new URL('../core.js', import.meta.url), join(folder, 'core.mjs'));
    cpSync(new URL('../games/song/rates.js', import.meta.url), join(folder, 'rates.js'));
    const song = await import(pathToFileURL(join(folder, 'core.mjs')));
    assert.deepEqual(song.RATES, { D: 25, C: 25, B: 25, A: 15, S: 10 });
    assert.equal(Object.values(song.RATES).reduce((sum, rate) => sum + rate, 0), 100);
    assert.deepEqual(RATES, { N: 55, R: 30, SR: 12, SSR: 3 });
    const cards = song.RANKS.map((rank) => ({ rank, id: rank }));
    for (const [roll, rank] of [[0, 'D'], [.249, 'D'], [.251, 'C'], [.499, 'C'], [.501, 'B'], [.749, 'B'], [.751, 'A'], [.899, 'A'], [.901, 'S'], [.9999, 'S']]) {
      assert.equal(song.draw(cards, () => roll).rank, rank, String(roll));
    }
    assert.equal(song.draw(cards, () => 0, song.TOP).rank, 'S');
    assert.equal(song.TICKETS.pity, 19);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});
