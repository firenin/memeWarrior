// 화면과 무관한 순수 함수. 브라우저, 서버 함수, 테스트가 함께 쓴다.
import { RATES, PITY } from './rates.js';
export { RATES };
export const RANKS = Object.keys(RATES); // 낮은 등급부터. 이름과 순서는 게임별 rates.js가 정한다
export const TOP = RANKS.at(-1);

// 뽑기권: 새 카드가 들어오는 네 시간대마다 충전된다. 선물로 받은 것은 최대치를 넘어도 그대로 둔다.
export const TICKETS = { join: 30, charge: 10, max: 20, shards: 10, pity: PITY };
const SLOT = 6 * 3600, KST = 9 * 3600;
export const chargeSlot = (seconds) => Math.floor((seconds + KST) / SLOT); // 한국 시간 0·6·12·18시에 1씩 커진다
export const nextCharge = (seconds) => ((chargeSlot(seconds) + 1) % 4) * 6; // 다음 충전 시각(시)

// 등급을 먼저 정하고, 그 등급 안에서 고르게 뽑는다.
export function draw(cards, rng = Math.random, sure = null) {
  let roll = rng() * 100;
  const rank = sure ?? RANKS.find((r) => (roll -= RATES[r]) < 0) ?? RANKS[0];
  const pool = cards.filter((c) => c.rank === rank);
  return pool[Math.floor(rng() * pool.length)];
}

// 카드나 등급이 바뀌면 달라지는 값. 열어 둔 화면이 옛 목록인지 알아볼 때 쓴다.
export function versionOf(cards) {
  let hash = 0;
  for (const char of cards.map((c) => `${c.id}:${c.rank}`).join()) hash = (Math.imul(hash, 31) + char.codePointAt()) | 0;
  return `${cards.length}.${hash >>> 0}`;
}

// 하루 네 번(0시, 6시, 12시, 18시) 추가한다. 늦게 실행돼도 그 시간대로 친다.
export const SLOTS = ['자정', '새벽', '정오', '저녁'];
export const slotOf = (hour) => SLOTS[Math.floor(hour / 6)];

// 최근에 들어온 카드부터. 같은 날이면 번호가 큰 쪽이 나중에 들어온 카드다.
export function recentCards(cards, count = 6) {
  return cards.toSorted((a, b) => b.history[0].date.localeCompare(a.history[0].date) || b.no - a.no).slice(0, count);
}

// 곡마다 마지막으로 실제 등급이 바뀐 기록만 뽑는다. 같은 날이면 집계 시각 순서다.
export function recentTierChanges(cards, count = 6) {
  return cards.flatMap((card) => {
    for (let i = card.history.length - 1; i > 0; i--) {
      const change = card.history[i], from = card.history[i - 1].rank;
      if (change.rank !== from) return [{ card, from, ...change }];
    }
    return [];
  }).toSorted((a, b) => b.date.localeCompare(a.date) || (parseInt(b.time) || 0) - (parseInt(a.time) || 0) || b.card.no - a.card.no).slice(0, count);
}

// 등급이 바뀐 기록을 '2026년 12월 SSR' 꼴로 만든다. 같은 달에 여러 번 바뀌었으면 날짜와 시각까지 적는다.
export function tierHistory({ history }) {
  return history.map(({ date, time, rank, up, down }) => {
    const [year, month, day] = date.split('-').map(Number);
    const crowded = history.filter((h) => h.date.startsWith(date.slice(0, 7))).length > 1;
    return { rank, when: `${year}년 ${month}월${crowded ? ` ${day}일${time ? ` ${time}` : ''}` : ''}`, ...(up !== undefined && { up, down }) };
  });
}

// 붐업·붐다운: 표는 쌓아 두고 매시 정각에 확인해, 차이가 이 수 이상인 카드만 한 단계 바꾼다
export const VOTE_GAP = 3;
export const dayOf = (seconds) => Math.floor((seconds + KST) / 86400); // 한국 날짜 번호
export const hourOf = (seconds) => Math.floor((seconds + KST) / 3600); // 한국 시간으로 센 시각 번호
export const hourStart = (hour) => ({ date: new Date(hour * 3600000).toISOString().slice(0, 10), time: `${hour % 24}시` });

// 요청으로 바뀐 등급을 카드의 history에 이어 붙인다. 가장 나중 기록이 지금 등급이다
export function withChanges(cards, changes) {
  return cards.map((card) => {
    const mine = changes.filter((c) => c.card === card.id).map(({ card: _, ...change }) => change);
    if (!mine.length) return card;
    const history = [...card.history, ...mine].sort((a, b) => a.date.localeCompare(b.date));
    return { ...card, history, rank: history.at(-1).rank };
  });
}

// 유저들이 고른 하이라이트 위치(초). 6초 안에 가장 많이 모인 곳을 찾고, VOTE_GAP명이 되면 그 가운데 값을 쓴다. count는 mine 가까이를 고른 사람 수
export function agreed(marks, mine) {
  const sorted = marks.toSorted((a, b) => a - b), groups = sorted.map((from) => sorted.filter((at) => at >= from && at <= from + 6));
  const best = groups.reduce((a, b) => (b.length > a.length ? b : a), []);
  return { start: best.length >= VOTE_GAP ? best[Math.floor((best.length - 1) / 2)] : null, count: Math.max(0, ...groups.filter((g) => g.includes(mine)).map((g) => g.length)) };
}

// 모인 표로 바뀔 등급. 어느 등급이 비면 뽑을 카드가 없으므로 마지막 한 장은 옮기지 않는다
export function tally(cards, votes) {
  const left = Object.fromEntries(RANKS.map((rank) => [rank, cards.filter((c) => c.rank === rank).length]));
  return votes.flatMap((vote) => {
    const from = cards.find((c) => c.id === vote.card)?.rank, gap = vote.up - vote.down;
    const rank = Math.abs(gap) >= VOTE_GAP && from ? RANKS[RANKS.indexOf(from) + Math.sign(gap)] : null;
    if (!rank || left[from] === 1) return [];
    left[from]--;
    left[rank]++;
    return [{ ...vote, rank }];
  });
}

// 띄어쓰기, 기호, 대소문자가 달라도 같은 제목으로 본다
export const plain = (text) => text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
export const WISHES = 5; // 노래 추가 요청은 하루에 이만큼

// 닉네임에 '이/가'를 붙인다. 숫자와 영문은 읽는 소리(영·일·삼·육·칠·팔, 엘·엠·엔·알)로 받침을 따진다
export function withSubject(word) {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  const closed = code >= 0 && code <= 11171 ? code % 28 > 0 : /[013678lmnr]$/i.test(word);
  return word + (closed ? '이' : '가');
}

// '를/을'을 붙인다. 한글로 끝나지 않으면 둘 다 적는다.
export function withObject(word) {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  return word + (code < 0 || code > 11171 ? '을(를)' : code % 28 ? '을' : '를');
}
