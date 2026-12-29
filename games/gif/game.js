// 여자 연예인 움짤 게임
export const GAME = {
  title: 'gifWarrior',
  stage: { message: '레디, 액션!', special: '명장면이 나왔어요!', extra: '<i class="film top"></i><i class="film bottom"></i><div class="leader"><b>3</b><b>2</b><b>1</b></div><i class="flash"></i>' },
  line: (card) => card.by,
  alt: (card) => `${card.name} 움짤`,
  // 목록에서는 가벼운 움짤을, 크게 볼 때는 원본을 쓴다
  photos: (card, { small }) => (small ? [card.tiny, card.gif] : [card.gif, card.tiny]).map((src) => ({ src, focus: card.focus })),
  credits: (card) => [{ text: `움짤 출처: Tenor`, url: card.source }],
  link: (card) => ['움짤 원본', card.source],
  searchText: (card) => card.name + card.by,
  sort: (a, b) => a.by.localeCompare(b.by, 'ko'),
};
