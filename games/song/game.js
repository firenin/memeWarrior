// 80~90년대생이 좋아할 노래 게임
const TAPE = `<svg viewBox="0 0 300 200" aria-hidden="true" stroke="#14231c" stroke-width="5" stroke-linejoin="round"> <rect class="body" x="6" y="10" width="288" height="184" rx="16" fill="#ff7aa8"/> <rect x="28" y="28" width="244" height="112" rx="8" fill="#fff8e1"/> <path d="M42 48h216" stroke="#ff7aa8" stroke-width="4"/> <rect x="60" y="66" width="180" height="58" rx="29" fill="#2b2f36"/> <g class="reel"><circle cx="92" cy="95" r="20" fill="#fff"/><path d="M92 79v9M92 102v9M76 95h9M99 95h9"/></g> <g class="reel"><circle cx="208" cy="95" r="20" fill="#fff"/><path d="M208 79v9M208 102v9M192 95h9M215 95h9"/></g> <circle cx="150" cy="95" r="21" fill="#ffc828"/> <text x="150" y="105" text-anchor="middle" stroke="none" fill="#14231c" font-size="28">?</text> <path d="M70 194l14-36h132l14 36z" fill="#e35c8b"/> <circle cx="112" cy="177" r="5" fill="#14231c" stroke="none"/><circle cx="188" cy="177" r="5" fill="#14231c" stroke="none"/> </svg>`;
const SPINES = ['#ffb300', '#4d7cfe', '#ff5c8a', '#22b07d', '#8a5cf6', '#ff7a3d', '#17a2b8', '#e0405e', '#5f6b7a'];

export const GAME = {
  title: 'songWarrior',
  stage: {
    message: '테이프를 고르는 중이에요', special: '숨겨 둔 명반을 찾았어요!', time: [2000, 3200],
    object: TAPE, // 메인의 붐박스 대신 뽑혀 나온 카세트를 보여 준다
    extra: `<div class="rack">${SPINES.map((color, i) => `<i style="--c:${color}"${i === 4 ? ' class="pick"' : ''}></i>`).join('')}</div>`,
  },
  line: (card) => `${card.by} · ${card.year}년`,
  alt: (card) => `${card.by} ${card.name}`,
  photos: (card) => ['maxresdefault', 'sddefault', 'hqdefault'].map((size) => ({ src: `https://i.ytimg.com/vi/${card.video}/${size}.jpg`, focus: `${card.focus ?? 50}% 50%` })),
  credits: (card) => [{ text: `사진 출처: 유튜브 ${card.credit}` }],
  link: (card) => ['노래 듣기', `https://www.youtube.com/watch?v=${card.video}`],
  searchText: (card) => card.name + card.by,
  sort: (a, b) => a.year - b.year,
};
