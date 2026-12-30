// songWarrior: '하이라이트부터 듣기'가 시작할 위치(초)를 start에 채운다.
//   node tools/start.mjs          값이 없는 곡만
//   node tools/start.mjs --all    있는 곡도 다시 구한다
//   --cache <파일>                받은 구간 기록을 둘 곳. 멈췄다 다시 돌리면 이어서 하고, 지우면 새로 받는다
//   --offline                     유튜브에 묻지 않고 받아 둔 기록만 쓴다
//   --dry                         memes.json은 쓰지 않고 결과만 본다
// 유튜브의 '다시 본 정도'(영상을 100칸으로 나눈 값)에서 처음으로 뚜렷하게 솟는 곳의 오르막을 고른다.
// 최고점은 마지막 후렴일 때가 많아 쓰지 않는다. 솟은 곳이 없으면 길이의 3분의 1로 어림하고,
// 기록이 없는 영상은 손대지 않는다(값이 없으면 플레이어가 3분의 1에서 튼다).
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const FILE = 'games/song/memes.json';
const arg = process.argv.slice(2), all = arg.includes('--all');
const CACHE = arg.includes('--cache') ? arg[arg.indexOf('--cache') + 1] : join(tmpdir(), 'song-heat.json');
const cache = existsSync(CACHE) ? JSON.parse(readFileSync(CACHE, 'utf8')) : {};
const targets = (cards) => cards.filter((c) => all || c.start === undefined);

const fails = new Map();
let stopped = '', row = 0;
async function fetchHeat(video) {
  const response = await fetch(`https://www.youtube.com/watch?hl=ko&gl=KR&v=${video}`, { headers: { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/140 Safari/537.36', 'accept-language': 'ko-KR,ko' }, signal: AbortSignal.timeout(15000) });
  if (response.status === 429 || new URL(response.url).hostname !== 'www.youtube.com') { stopped ||= `유튜브가 막았다(${response.status})`; throw new Error(stopped); }
  const page = await response.text();
  if (/로봇이 아님|not a bot/.test(page)) { stopped ||= '봇 확인 화면이 나왔다'; throw new Error(stopped); }
  const length = Number(page.match(/"lengthSeconds":"(\d+)"/)?.[1]);
  if (!length) throw new Error(`길이를 찾지 못했다(${response.status})`);
  const heat = [...page.matchAll(/"startMillis":"(\d+)","durationMillis":"\d+","intensityScoreNormalized":([\d.eE-]+)/g)].map((m) => [m[1] / 1000, Number(Number(m[2]).toFixed(4))]);
  return { length, heat };
}

// 시작할 초. 뚜렷하게 솟은 곳이 없으면 null
function highlight({ length, heat }) {
  const v = heat.map((_, i) => { const near = heat.slice(Math.max(0, i - 1), i + 2); return near.reduce((sum, h) => sum + h[1], 0) / near.length; });
  const peaks = [];
  // 맨 앞 칸은 누구나 보므로 둘째 칸부터 골과 봉우리를 짝짓는다. 조금 꺼진 것은 같은 봉우리로 본다
  for (let i = 2, low = 1, top = 1; i <= v.length; i++) {
    if (v[i] > v[top]) { top = i; continue; }
    const rise = v[top] - v[low];
    if (i < v.length && rise > 0 && v[top] - v[i] <= Math.max(0.03, rise * 0.2)) continue;
    if (rise > 0) {
      let full = low;
      while (v[full] < v[low] + rise * 0.85) full++;
      let on = full; // 다 오른 곳에서 최대 네 칸 거슬러 오르막 중턱으로
      while (on > low && on > full - 4 && v[on - 1] >= v[low] + rise * 0.6) on--;
      peaks.push({ at: heat[on][0], full: heat[full][0], rise, high: v[top] });
    }
    low = top = i;
  }
  const base = [...v].sort((a, b) => a - b)[Math.floor(v.length * 0.3)];
  const inside = peaks.filter((p) => p.at >= length * 0.03 && p.at <= length * 0.78); // 끝은 엔딩일 때가 많다
  const best = Math.max(...inside.map((p) => p.high)), room = best - base;
  const later = inside.find((p) => p.at >= length * 0.15 && p.rise >= Math.max(0.1, room * 0.25) && p.high >= base + room * 0.4);
  // 앞쪽은 전주를 건너뛴 자국일 때가 많아, 가장 높으면서 크게 솟았거나 뒤쪽에 그만한 곳이 없을 때만 쓴다
  const early = inside.find((p) => p.at < length * 0.15 && p.high >= best * 0.95 && p.rise >= 0.2);
  const found = early && (!later || (later.at > length / 2 && later.high < best * 0.95) || (early.at >= length * 0.08 && early.rise >= 0.3)) ? { at: early.full } : later; // 앞쪽 오르막은 전주라 다 오른 곳부터
  return room >= 0.1 && found ? Math.max(0, Math.round(found.at) - 3) : null;
}

const queue = [...new Set(targets(JSON.parse(readFileSync(FILE, 'utf8')).cards).map((c) => c.video))].filter((v) => !cache[v] && !arg.includes('--offline'));
await Promise.all(Array.from({ length: 2 }, async () => {
  for (let video; !stopped && (video = queue.shift());) {
    try {
      cache[video] = await fetchHeat(video); row = 0;
      if (Object.keys(cache).length % 25 === 0) writeFileSync(CACHE, JSON.stringify(cache));
    } catch (error) { fails.set(video, error.message); if (++row >= 8) stopped ||= '실패가 이어졌다'; }
    await new Promise((r) => setTimeout(r, 2000));
  }
}));
writeFileSync(CACHE, JSON.stringify(cache));
console.log(`기록 ${Object.keys(cache).length}편, 실패 ${fails.size}편${stopped ? `, 멈춤: ${stopped}` : ''}`, [...fails].slice(0, 20));

// 받는 동안 다른 곳에서 바뀌었을 수 있어 다시 읽고 start만 바꾼다
const raw = readFileSync(FILE, 'utf8'), data = JSON.parse(raw), starts = new Map(), sure = new Set(); // sure: 다시 본 구간으로 정한 곡. 관리자 페이지가 나머지부터 들려준다
const guess = [], empty = [];
let heated = 0, moved = 0;
for (const card of targets(data.cards)) {
  const got = cache[card.video];
  if (!got) continue; // 못 받은 곡은 있던 값을 둔다
  if (got.heat.length < 20) { empty.push(card.id); continue; }
  const at = highlight(got), before = card.start;
  if (at === null) guess.push(card.id); else { heated++; sure.add(card.id); }
  const start = at ?? Math.round(got.length / 3);
  starts.set(card.id, start);
  if (before !== undefined && Math.abs(before - start) > 10) moved++;
}
// 카드 한 장이 한 줄이다. 다른 값의 띄어쓰기까지 그대로 두려고 글자만 갈아 끼운다
const next = raw.split('\n').map((line) => {
  const start = starts.get(line.match(/^ {4}\{.*?"id": "([^"]+)"/)?.[1]);
  if (start === undefined) return line;
  const id = line.match(/"id": "([^"]+)"/)[1];
  return line.replace(/, "start": [\d.]+/, '').replace(/, "sure": true/, '').replace(/\}(,?)$/, `, "start": ${start}${sure.has(id) ? ', "sure": true' : ''}}$1`);
}).join('\n');
if (JSON.parse(next).cards.some((c) => starts.has(c.id) && c.start !== starts.get(c.id))) throw new Error('start를 넣지 못한 줄이 있다');
if (!arg.includes('--dry')) writeFileSync(FILE, next);
console.log(`다시 본 구간 ${heated}곡, 솟은 곳이 없어 3분의 1로 어림 ${guess.length}곡, 기록 없음 ${empty.length}곡, 10초 넘게 바뀜 ${moved}곡`);
console.log('어림:', guess.join(' '), '\n기록 없음:', empty.join(' '));
