// 카드 목록을 고치는 유일한 도구. 등급 변경은 반드시 이것으로 해야 티어 기록이 남는다.
//   node tools/cards.mjs rank <id> <등급> [YYYY-MM-DD]   등급 변경
//   node tools/cards.mjs add <새카드.json> [YYYY-MM-DD]         새 카드 추가 (배열, id가 겹치면 거절)
//   node tools/cards.mjs check [id...]                           영상, 썸네일, 움짤이 살아 있는지 확인
// 끝에 --game gif 또는 --game song을 붙이면 다른 게임의 카드 목록을 다룬다.
import { readFileSync, writeFileSync } from 'node:fs';
import { slotOf } from '../core.js';

const argv = process.argv.slice(2), at = argv.indexOf('--game');
const game = at < 0 ? 'meme' : argv.splice(at, 2)[1];
const FILE = new URL({ meme: '../data/memes.json', gif: '../games/gif/memes.json', song: '../games/song/memes.json' }[game] ?? fail(`없는 게임: ${game}`), import.meta.url);
const { RATES } = await import(game === 'song' ? '../games/song/rates.js' : '../rates.js'), RANKS = Object.keys(RATES);
const SAME = game === 'gif' ? ['id', 'gif', 'by'] : ['id', 'video']; // 겹치면 안 되는 항목
const KEYS = ['no', 'id', 'rank', 'name', 'alias', 'by', 'birth', 'year', 'peak', 'about', 'video', 'gif', 'tiny', 'credit', 'source', 'focus', 'vertical', 'animation', 'animationFocus', 'animationCredit', 'animationSource', 'slot', 'history', 'start', 'sure'];
const { cards } = JSON.parse(readFileSync(FILE, 'utf8'));
const [command, ...args] = argv;
const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' }).format();
const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Seoul', hour: '2-digit', hourCycle: 'h23' }).format());
function fail(message) { console.error(message); process.exit(1); }
const dateOf = (value = today) => (/^\d{4}-\d{2}-\d{2}$/.test(value) ? value : fail(`날짜 형식이 틀렸다: ${value}`));

function save() {
  const sorted = RANKS.toReversed().flatMap((rank) => cards.filter((c) => c.rank === rank));
  const line = (card) => `    {${KEYS.filter((k) => card[k] !== undefined).map((k) => `${JSON.stringify(k)}: ${JSON.stringify(card[k])}`).join(', ')}}`;
  writeFileSync(FILE, `{\n  "cards": [\n${sorted.map(line).join(',\n')}\n  ]\n}\n`);
  console.log(`${sorted.length}장 저장: ${RANKS.map((r) => `${r} ${sorted.filter((c) => c.rank === r).length}`).join(', ')}`);
}

if (command === 'rank') {
  const [id, rank, date] = args, on = dateOf(date);
  const card = cards.find((c) => c.id === id) ?? fail(`없는 카드: ${id}`);
  if (!RANKS.includes(rank)) fail(`없는 등급: ${rank}`);
  if (card.rank === rank) fail(`${card.name}은(는) 이미 ${rank}`);
  if (game === 'meme' && rank === 'SSR' && !card.animation) fail('SSR로 올리려면 움짤(animation, animationCredit, animationSource)이 먼저 필요하다');
  const last = card.history.at(-1);
  if (on < last.date) fail(`마지막 기록(${last.date})보다 앞선 날짜`);
  if (on === last.date) card.history.pop(); // 같은 날 다시 고치면 마지막 결정만 남긴다
  if (card.history.at(-1)?.rank !== rank) card.history.push({ date: on, rank });
  console.log(`${card.name}: ${card.rank} → ${rank}`);
  card.rank = rank;
  save();
} else if (command === 'add') {
  const on = dateOf(args[1]);
  for (const card of JSON.parse(readFileSync(args[0], 'utf8'))) {
    if (cards.some((c) => SAME.some((key) => c[key] === card[key]))) fail(`이미 있는 카드나 영상: ${card.id}`);
    if (!RANKS.includes(card.rank)) fail(`없는 등급: ${card.id}`);
    cards.push({ ...card, no: Math.max(...cards.map((c) => c.no)) + 1, slot: slotOf(hour), history: [{ date: on, rank: card.rank }] });
  }
  save();
} else if (command === 'check') {
  const list = [...(args.length ? cards.filter((c) => args.includes(c.id)) : cards)];
  let bad = 0;
  const get = (url) => fetch(url, { signal: AbortSignal.timeout(15000) });
  await Promise.all(Array.from({ length: 6 }, async () => {
    for (let card; (card = list.pop());) {
      const problems = [];
      try {
        if (game === 'gif') {
          for (const [key, max] of [['gif', 7e6], ['tiny', 2e6]]) {
            const res = await get(card[key]), size = (await res.arrayBuffer()).byteLength;
            if (!res.ok || res.headers.get('content-type') !== 'image/gif') problems.push(`${key} 없음`);
            else if (size > max) problems.push(`${key} ${(size / 1e6).toFixed(1)}MB`);
          }
        } else if (!(await get(`https://www.youtube.com/oembed?format=json&url=https://www.youtube.com/watch?v=${card.video}`)).ok) problems.push('영상 없음');
        if (card.video && !(await get(`https://i.ytimg.com/vi/${card.video}/hqdefault.jpg`)).ok) problems.push('썸네일 없음');
        if (card.animation && !(await get(card.animation)).ok) problems.push('움짤 없음');
      } catch (error) { problems.push(error.message); }
      if (problems.length) { bad++; console.log(card.id, card.name, problems.join(', ')); }
    }
  }));
  console.log(`확인 끝, 문제 ${bad}장`);
  process.exitCode = bad ? 1 : 0;
} else fail('사용법: node tools/cards.mjs rank|add|check (파일 맨 위 설명 참고)');
