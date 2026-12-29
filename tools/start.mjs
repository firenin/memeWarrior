// songWarrior: 노래를 틀 때 시작할 위치(초)를 start에 채운다. 이미 있는 곡은 건드리지 않는다.
//   node tools/start.mjs
// 유튜브의 '가장 많이 다시 본 구간'은 후렴일 때가 많다. 기록이 없는 영상은 3분의 1 지점으로 한다.
import { readFileSync, writeFileSync } from 'node:fs';

const FILE = 'games/song/memes.json';
const raw = readFileSync(FILE, 'utf8'), data = JSON.parse(raw);
const queue = data.cards.filter((c) => c.start === undefined);
const count = { heat: 0, third: 0, fail: [] };

async function find(card) {
  const page = await (await fetch(`https://www.youtube.com/watch?hl=ko&gl=KR&v=${card.video}`, { headers: { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/140 Safari/537.36', 'accept-language': 'ko-KR,ko' }, signal: AbortSignal.timeout(15000) })).text();
  const length = Number(page.match(/"lengthSeconds":"(\d+)"/)?.[1]);
  if (!length) throw new Error('길이를 찾지 못했다');
  // 맨 앞은 누구나 보고, 맨 끝은 후렴이 아니라 엔딩일 때가 많아 뺀다
  const spots = [...page.matchAll(/"startMillis":"(\d+)","durationMillis":"\d+","intensityScoreNormalized":([\d.eE-]+)/g)]
    .map((m) => ({ at: m[1] / 1000, heat: Number(m[2]) })).filter(({ at }) => at > length * 0.1 && at < length * 0.8);
  if (!spots.length) { count.third++; return Math.round(length / 3); }
  count.heat++;
  return Math.max(0, Math.round(spots.reduce((a, b) => (b.heat > a.heat ? b : a)).at) - 3);
}

await Promise.all(Array.from({ length: 5 }, async () => {
  for (let card; (card = queue.shift());) {
    try { card.start = await find(card); } catch (error) { count.fail.push(`${card.id}: ${error.message}`); }
    await new Promise((r) => setTimeout(r, 300));
  }
}));
const line = (card) => `    {${Object.entries(card).map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(', ')}}`; // cards.mjs와 같은 모양
writeFileSync(FILE, `{\n  "cards": [\n${data.cards.map(line).join(',\n')}\n  ]\n}\n`);
console.log(`많이 본 구간 ${count.heat}곡, 3분의 1 지점 ${count.third}곡, 실패 ${count.fail.length}곡`, count.fail.slice(0, 5));
