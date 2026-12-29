// 게임마다 다른 문구와 사진 규칙. 다른 게임은 games/<이름>/game.js가 이 파일을 대신한다.
const youtube = (card) => ['maxresdefault', 'sddefault', 'hqdefault'].map((size) => ({ src: `https://i.ytimg.com/vi/${card.video}/${size}.jpg`, focus: `${card.focus ?? 50}% 50%`, vertical: card.vertical }));

export const GAME = {
  title: 'memeWarrior',
  stage: { message: '새 이슈가 들어왔어요', special: '긴급 속보예요!', extra: '<p class="news"><b>속보</b><span>지금 막 들어온 이슈입니다 · 지금 막 들어온 이슈입니다 · 지금 막 들어온 이슈입니다</span></p>' },
  line: (card) => `${card.peak.replace('-0', '년 ').replace('-', '년 ')}월 이슈`,
  alt: (card) => `${card.name} 이슈`,
  // 앞에서부터 차례로 시도할 사진. 움짤은 카드 내용이라 ‘동작 줄이기’에서도 보여준다
  photos: (card) => [...(card.rank === 'SSR' && card.animation ? [{ src: card.animation, focus: card.animationFocus ?? '50% 50%' }] : []), ...youtube(card)],
  credits: (card) => [{ text: `사진 출처: 유튜브 ${card.credit}` }, ...(card.rank === 'SSR' && card.animationSource ? [{ text: `움짤 출처: ${card.animationCredit}`, url: card.animationSource }] : [])],
  link: (card) => ['원본 영상', `https://www.youtube.com/watch?v=${card.video}`],
  searchText: (card) => card.name,
  sort: (a, b) => b.peak.localeCompare(a.peak),
};
