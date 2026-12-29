// 화면과 무관한 순수 함수. 브라우저, 서버 함수, 테스트가 함께 쓴다.
export const RANKS = ['N', 'R', 'SR', 'SSR'];
export const RATES = { N: 55, R: 30, SR: 12, SSR: 3 }; // 합계 100(%)

// 등급을 먼저 정하고, 그 등급 안에서 고르게 뽑는다.
export function draw(cards, rng = Math.random) {
  let roll = rng() * 100;
  const rank = RANKS.find((r) => (roll -= RATES[r]) < 0) ?? 'N';
  const pool = cards.filter((c) => c.rank === rank);
  return pool[Math.floor(rng() * pool.length)];
}

// 쓸 수 있는 닉네임이면 다듬은 값, 아니면 null
export function cleanNick(value) {
  const nick = typeof value === 'string' ? value.normalize('NFC').trim() : '';
  return /^[가-힣ㄱ-ㅎㅏ-ㅣa-zA-Z0-9_]{1,10}$/.test(nick) ? nick : null;
}

// '를/을'을 붙인다. 한글로 끝나지 않으면 둘 다 적는다.
export function withObject(word) {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  return word + (code < 0 || code > 11171 ? '을(를)' : code % 28 ? '을' : '를');
}
