// 화면과 무관한 순수 함수. 브라우저, 서버 함수, 테스트가 함께 쓴다.
export const RANKS = ['N', 'R', 'SR', 'SSR'];
export const RATES = { N: 55, R: 30, SR: 12, SSR: 3 }; // 합계 100(%)

// 뽑기권: 새 카드가 들어오는 네 시간대마다 충전된다. 선물로 받은 것은 최대치를 넘어도 그대로 둔다.
export const TICKETS = { join: 30, charge: 10, max: 20, shards: 10, pity: 60 };
const SLOT = 6 * 3600, KST = 9 * 3600;
export const chargeSlot = (seconds) => Math.floor((seconds + KST) / SLOT); // 한국 시간 0·6·12·18시에 1씩 커진다
export const nextCharge = (seconds) => ((chargeSlot(seconds) + 1) % 4) * 6; // 다음 충전 시각(시)

// 등급을 먼저 정하고, 그 등급 안에서 고르게 뽑는다.
export function draw(cards, rng = Math.random, sure = null) {
  let roll = rng() * 100;
  const rank = sure ?? RANKS.find((r) => (roll -= RATES[r]) < 0) ?? 'N';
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

// 등급이 바뀐 기록을 '2026년 12월 SSR' 꼴로 만든다. 같은 달에 여러 번 바뀌었으면 날짜까지 적는다.
export function tierHistory({ history }) {
  return history.map(({ date, rank }) => {
    const [year, month, day] = date.split('-').map(Number);
    const crowded = history.filter((h) => h.date.startsWith(date.slice(0, 7))).length > 1;
    return { rank, when: `${year}년 ${month}월${crowded ? ` ${day}일` : ''}` };
  });
}

// '를/을'을 붙인다. 한글로 끝나지 않으면 둘 다 적는다.
export function withObject(word) {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  return word + (code < 0 || code > 11171 ? '을(를)' : code % 28 ? '을' : '를');
}
