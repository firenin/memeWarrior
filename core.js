// 화면과 무관한 순수 함수. 브라우저와 테스트가 함께 쓴다.
export const RANKS = ['N', 'R', 'SR', 'SSR'];
export const RATES = { N: 55, R: 30, SR: 12, SSR: 3 }; // 합계 100(%)
export const emptySave = () => ({ v: 3, owned: {}, pulls: 0, daily: '' });

// 등급을 먼저 정하고, 그 등급 안에서 고르게 뽑는다.
export function draw(cards, rng = Math.random) {
  let roll = rng() * 100;
  const rank = RANKS.find((r) => (roll -= RATES[r]) < 0) ?? 'N';
  const pool = cards.filter((c) => c.rank === rank);
  return pool[Math.floor(rng() * pool.length)];
}

// 아래 함수들은 저장 데이터의 원본을 바꾸지 않는다.
export function addCard(save, card) {
  const had = save.owned[card.id] ?? 0;
  return { save: { ...save, owned: { ...save.owned, [card.id]: had + 1 } }, isNew: !had };
}

export function pull(save, cards, count, rng = Math.random) {
  const results = [];
  let next = { ...save, pulls: save.pulls + count };
  for (let i = 0; i < count; i++) {
    const card = draw(cards, rng);
    const added = addCard(next, card);
    next = added.save;
    results.push({ card, isNew: added.isNew });
  }
  return { save: next, results };
}

// 한국 시간 기준 날짜(YYYY-MM-DD)
export const kstDate = (now = Date.now()) => new Date(now + 9 * 3600e3).toISOString().slice(0, 10);

// 날짜만으로 정하므로 서버 없이도 모두 같은 카드를 받는다.
export function dailyCard(cards, date) {
  let hash = 2166136261;
  for (const ch of `daily:${date}`) hash = Math.imul(hash ^ ch.charCodeAt(0), 16777619);
  hash = Math.imul(hash ^ (hash >>> 15), 2246822507);
  return cards[((hash ^ (hash >>> 13)) >>> 0) % cards.length];
}

// 저장 데이터가 깨졌거나 카드가 바뀌어도 쓸 수 있는 값만 살린다.
export function parseSave(text, cards) {
  let raw;
  try { raw = JSON.parse(text); } catch { return emptySave(); }
  if (!raw || ![1, 2, 3].includes(raw.v)) return emptySave();
  const count = (n) => (Number.isSafeInteger(n) && n > 0 ? n : 0);
  const owned = {};
  for (const { id } of cards) if (count(raw.owned?.[id])) owned[id] = raw.owned[id];
  return { v: 3, owned, pulls: count(raw.pulls), daily: typeof raw.daily === 'string' ? raw.daily : '' };
}
