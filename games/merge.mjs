// 조사한 카드를 games/<이름>/memes.json으로 모은다. node games/merge.mjs gif|song <파일...>
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { RANKS } from '../core.js';

const [key, ...files] = process.argv.slice(2), file = `games/${key}/memes.json`;
const cards = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')).cards : [];
const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' }).format();
const shape = {
  gif: (c) => ({ name: c.name, by: c.person, about: c.about, gif: c.gif, tiny: c.tiny, focus: c.gifFocus, credit: c.credit, source: c.source }),
  song: (c) => ({ name: c.title, by: c.artist, year: c.year, about: c.about, video: c.video, credit: c.credit.trim(), focus: c.focus ?? 50 }),
}[key];
const fresh = files.flatMap((f) => JSON.parse(readFileSync(f, 'utf8'))).filter((c) => !cards.some((old) => old.id === c.id));
// 높은 등급부터 번호를 매긴다. 이미 있는 카드의 번호는 바뀌지 않는다
let no = Math.max(0, ...cards.map((c) => c.no));
for (const rank of RANKS.toReversed()) for (const c of fresh.filter((x) => x.rank === rank)) cards.push({ no: ++no, id: c.id, rank, ...shape(c), history: [{ date: today, rank }] });
writeFileSync(file, `{\n  "cards": [\n${cards.map((c) => `    ${JSON.stringify(c)}`).join(',\n')}\n  ]\n}\n`);
console.log(`${key} ${cards.length}장:`, RANKS.map((r) => `${r} ${cards.filter((c) => c.rank === r).length}`).join(', '));
