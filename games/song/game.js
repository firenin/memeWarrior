// 80~90년대생이 좋아할 노래 게임
export const GAME = {
  title: 'songWarrior',
  line: (card) => `${card.by} · ${card.year}년`,
  alt: (card) => `${card.by} ${card.name}`,
  photos: (card) => ['maxresdefault', 'sddefault', 'hqdefault'].map((size) => ({ src: `https://i.ytimg.com/vi/${card.video}/${size}.jpg`, focus: `${card.focus ?? 50}% 50%` })),
  credits: (card) => [{ text: `사진 출처: 유튜브 ${card.credit}` }],
  link: (card) => ['노래 듣기', `https://www.youtube.com/watch?v=${card.video}`],
  searchText: (card) => card.name + card.by,
  sort: (a, b) => a.year - b.year,
};
