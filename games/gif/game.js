// 여자 연예인 움짤 게임
export const GAME = {
  title: 'gifWarrior',
  line: (card) => card.by,
  alt: (card) => `${card.name} 움짤`,
  // 목록에서는 가벼운 움짤을, 크게 볼 때는 원본을 쓴다
  photos: (card, { small }) => (small ? [card.tiny, card.gif] : [card.gif, card.tiny]).map((src) => ({ src, focus: card.focus })),
  credits: (card) => [{ text: `움짤 출처: ${card.credit}`, url: card.source }],
  link: (card) => ['움짤 원본', card.source],
  searchText: (card) => card.name + card.by,
  sort: (a, b) => a.by.localeCompare(b.by, 'ko'),
};
