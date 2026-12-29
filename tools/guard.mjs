// 자동 업데이트가 만든 카드 목록이 정해진 범위 안에서만 바뀌었는지 검사한다.
//   node tools/guard.mjs <이전 memes.json> <새 memes.json> [meme|gif|song]
import { readFileSync } from 'node:fs';
import { RATES } from '../rates.js';
import { RATES as SONG } from '../games/song/rates.js';

const TENOR = /^https:\/\/media\d*\.tenor\.com\/[\w\-./%]+\.gif$/, YOUTUBE = /^[\w-]{11}$/;
// 새 카드가 게임마다 갖춰야 할 것. 웹에서 읽은 내용이 섞여 들어와도 정해진 곳의 사진만 쓰게 한다
const SHAPES = {
  meme: (c) => YOUTUBE.test(c.video),
  // 움짤 게임은 만 20세가 넘은 사람만 넣는다
  gif: (c) => TENOR.test(c.gif) && TENOR.test(c.tiny) && /^https:\/\/tenor\.com\/[\w\-./%]+$/.test(c.source) && /^\d+% \d+%$/.test(c.focus) && Number.isInteger(c.birth) && c.birth > 1920 && c.birth <= new Date().getFullYear() - 20 && c.rank !== 'SSR',
  song: (c) => YOUTUBE.test(c.video) && Number.isInteger(c.year) && c.year >= 1985 && c.year <= 2015 && c.focus >= 0 && c.focus <= 100 && c.rank in SONG && c.rank !== 'S',
};
const fixed = ({ rank, history, ...rest }) => JSON.stringify(Object.entries(rest).sort());

export function problems(before, after, game = 'meme') {
  const found = [], now = new Map(after.map((c) => [c.id, c])), old = new Set(before.map((c) => c.id));
  const added = after.filter((c) => !old.has(c.id));
  const RANKS = Object.keys(game === 'song' ? SONG : RATES);
  let moved = 0;
  for (const card of before) {
    const next = now.get(card.id);
    if (!next) { found.push(`${card.id}: 카드가 사라졌다`); continue; }
    if (next.rank !== card.rank) {
      moved++;
      if (Math.abs(RANKS.indexOf(next.rank) - RANKS.indexOf(card.rank)) !== 1) found.push(`${card.id}: 한 번에 한 단계만 바꿀 수 있다`);
    }
    if (next.no !== card.no || next.name !== card.name) found.push(`${card.id}: 번호나 이름이 바뀌었다`);
    else if (game !== 'meme' && fixed(next) !== fixed(card)) found.push(`${card.id}: 카드 내용이 바뀌었다`);
    const kept = next.rank === card.rank ? next.history : next.history.slice(0, -1);
    const same = JSON.stringify(kept) === JSON.stringify(card.history);
    const sameDay = next.rank !== card.rank && next.history.at(-1).date === card.history.at(-1).date;
    if (!same && !sameDay) found.push(`${card.id}: 지난 티어 기록이 바뀌었다`);
  }
  if (added.length > 3) found.push(`새 카드가 ${added.length}장이다(최대 3장)`);
  if (moved > 5) found.push(`티어 변동이 ${moved}장이다(최대 5장)`);
  for (const c of added) {
    if (!/^[a-z0-9_]+$/.test(c.id) || c.name.length > 18 || c.about.length > 80 || /[<>]|https?:/.test(c.name + c.about)) found.push(`${c.id}: 새 카드 형식`);
    if (!SHAPES[game](c)) found.push(`${c.id}: 새 카드의 사진 주소나 필수 항목`);
    if (game !== 'meme' && (!c.by || c.by.length > 14 || /[<>]|https?:/.test(c.by))) found.push(`${c.id}: 사람이나 가수 이름`);
    if (game === 'gif' && after.some((x) => x !== c && (x.by === c.by || x.gif === c.gif))) found.push(`${c.id}: 이미 있는 사람이나 움짤`);
  }
  return found;
}

if (process.argv[2]) {
  const [before, after] = process.argv.slice(2, 4).map((file) => JSON.parse(readFileSync(file, 'utf8')).cards);
  const found = problems(before, after, process.argv[4]);
  if (found.length) { console.error(found.join('\n')); process.exit(1); }
  console.log(`검사 통과: ${before.length}장 → ${after.length}장`);
}
