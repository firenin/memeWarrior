// 자동 업데이트가 만든 카드 목록이 정해진 범위 안에서만 바뀌었는지 검사한다.
//   node tools/guard.mjs <이전 memes.json> <새 memes.json>
import { readFileSync } from 'node:fs';
import { RANKS } from '../core.js';

export function problems(before, after) {
  const found = [], now = new Map(after.map((c) => [c.id, c])), old = new Set(before.map((c) => c.id));
  const added = after.filter((c) => !old.has(c.id));
  let moved = 0;
  for (const card of before) {
    const next = now.get(card.id);
    if (!next) { found.push(`${card.id}: 카드가 사라졌다`); continue; }
    if (next.rank !== card.rank) {
      moved++;
      if (Math.abs(RANKS.indexOf(next.rank) - RANKS.indexOf(card.rank)) !== 1) found.push(`${card.id}: 한 번에 한 단계만 바꿀 수 있다`);
    }
    if (next.no !== card.no || next.name !== card.name) found.push(`${card.id}: 번호나 이름이 바뀌었다`);
    const kept = next.rank === card.rank ? next.history : next.history.slice(0, -1);
    const same = JSON.stringify(kept) === JSON.stringify(card.history);
    const sameDay = next.rank !== card.rank && next.history.at(-1).date === card.history.at(-1).date;
    if (!same && !sameDay) found.push(`${card.id}: 지난 티어 기록이 바뀌었다`);
  }
  if (added.length > 3) found.push(`새 카드가 ${added.length}장이다(최대 3장)`);
  if (moved > 5) found.push(`티어 변동이 ${moved}장이다(최대 5장)`);
  for (const c of added) {
    if (!/^[a-z0-9_]+$/.test(c.id) || c.name.length > 18 || c.about.length > 80 || /[<>]|https?:/.test(c.name + c.about)) found.push(`${c.id}: 새 카드 형식`);
  }
  return found;
}

if (process.argv[2]) {
  const [before, after] = process.argv.slice(2).map((file) => JSON.parse(readFileSync(file, 'utf8')).cards);
  const found = problems(before, after);
  if (found.length) { console.error(found.join('\n')); process.exit(1); }
  console.log(`검사 통과: ${before.length}장 → ${after.length}장`);
}
