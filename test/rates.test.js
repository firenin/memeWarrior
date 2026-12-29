import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { RATES } from '../core.js';

test('송워리어는 별도 확률로 뽑고 기본 게임 확률과 SSR 보장은 유지한다', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'song-rates-'));
  try {
    cpSync(new URL('../core.js', import.meta.url), join(folder, 'core.mjs'));
    cpSync(new URL('../games/song/rates.js', import.meta.url), join(folder, 'rates.js'));
    const song = await import(pathToFileURL(join(folder, 'core.mjs')));
    assert.deepEqual(song.RATES, { N: 79.6, R: 18.9, SR: 1, SSR: 0.5 });
    assert.equal(Object.values(song.RATES).reduce((sum, rate) => sum + rate, 0), 100);
    assert.deepEqual(RATES, { N: 55, R: 30, SR: 12, SSR: 3 });
    const cards = song.RANKS.map((rank) => ({ rank, id: rank }));
    for (const [roll, rank] of [[0, 'N'], [.79599, 'N'], [.79601, 'R'], [.98499, 'R'], [.98501, 'SR'], [.99499, 'SR'], [.99501, 'SSR'], [.99999, 'SSR']]) {
      assert.equal(song.draw(cards, () => roll).rank, rank, String(roll));
    }
    assert.equal(song.draw(cards, () => 0, 'SSR').rank, 'SSR');
    assert.equal(song.TICKETS.pity, 200);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});
