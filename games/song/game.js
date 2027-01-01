import { DECOR } from './decor.js';
import { MINIMI } from './minimi.js';
import { MASCOT } from './mascot.js';
import { GOODS } from './goods.js';

// 80~90년대생이 좋아할 노래 게임
const TAPE = `<svg viewBox="0 0 300 200" aria-hidden="true" stroke="#494158" stroke-width="1.5" stroke-linejoin="round">
  <rect class="body" x="9" y="10" width="282" height="180" rx="12" fill="#cdc8d6"/>
  <path d="M20 12h260M13 177h274" stroke="#f5efff"/>
  <rect x="27" y="28" width="246" height="112" rx="5" fill="#f9f2e4"/>
  <path class="tape-accent" d="M28 29h244v25H28z" fill="#c2aedc" stroke="none"/>
  <g stroke="none" fill="#4e435f" font-family="Consolas, monospace"><text x="38" y="46" font-size="10" letter-spacing="2">MY MEMORY MIX</text><text x="250" y="46" font-size="10">A</text></g>
  <path d="M38 62h224M38 68h224" stroke="#c9c0cd" stroke-width=".8"/>
  <rect x="48" y="78" width="204" height="46" rx="23" fill="#4c4258"/>
  <path d="M93 101h114" stroke="#211e2c" stroke-width="13"/>
  <g class="reel" fill="#ebe5ed" stroke="#9a8da6" stroke-width="3"><circle cx="82" cy="101" r="17"/><path d="M82 85v10m0 12v10M66 101h10m12 0h10"/></g>
  <g class="reel" fill="#ebe5ed" stroke="#9a8da6" stroke-width="3"><circle cx="218" cy="101" r="17"/><path d="M218 85v10m0 12v10M202 101h10m12 0h10"/></g>
  <path d="M73 189l13-36h128l13 36z" fill="#b7afc4"/>
  <g stroke="none" fill="#eee9f2"><circle cx="108" cy="173" r="4"/><circle cx="192" cy="173" r="4"/></g>
  <g stroke="none" fill="#696074" font-family="Consolas, monospace"><text x="38" y="134" font-size="5" letter-spacing="1.5">NORMAL POSITION / TYPE I</text><text x="241" y="134" font-size="7">C-90</text></g>
  <g fill="#8e839b" stroke="none"><circle cx="20" cy="21" r="2"/><circle cx="280" cy="21" r="2"/><circle cx="20" cy="179" r="2"/><circle cx="280" cy="179" r="2"/></g>
</svg>`;
const SPINES = ['#c4a2a9', '#a7b5ca', '#c7b98e', '#8fae9f', '#b6a3ce', '#c5a387', '#91a9b4', '#b1a3b4', '#b8baa2'];

// 왼쪽 틀의 앨범 그림. 모두 직접 그렸고 글귀, 스티커, 오늘의 기분이 그림과 함께 바뀐다. 글귀가 놓일 위쪽 70은 비워 둔다
const COVERS = [
  { alt: 'CD', ink: '#344b47', note: ['CD 한 장이면', '하루가 다 갔다'], sticker: ['MY', 'PLAYLIST'], mood: '♥ 추억모드', art: `
    <path fill="#c6d9cf" d="M0 0h200v224H0z"/><circle cx="122" cy="146" r="70" fill="#8fb0a8" opacity=".5"/><circle cx="118" cy="142" r="70" fill="#2b3c38"/>
    <g fill="none" stroke="#4a5b55"><circle cx="118" cy="142" r="63"/><circle cx="118" cy="142" r="55"/><circle cx="118" cy="142" r="47"/><circle cx="118" cy="142" r="39"/></g>
    <path d="M118 142 62 100a70 70 0 0 1 22-19zM118 142l56 42a70 70 0 0 1-22 19z" fill="#fff" opacity=".12"/><circle cx="118" cy="142" r="28" fill="#d5a773"/><circle cx="118" cy="142" r="9" fill="#c6d9cf" stroke="#465a56" stroke-width="3"/>` },
  { alt: '밤에 문자가 온 폴더폰', ink: '#f6ecff', note: ['알 다 떨어지기 전에', '답장 줘... ㅠ_ㅠ'], sticker: ['문자왔숑', '♡ 1통'], mood: '☎ 문자 기다림', art: `
    <path fill="#5a5584" d="M0 0h200v224H0z"/><path fill="#706a9b" d="M0 168h200v56H0z"/><g fill="#ffe9a8"><path d="M22 84h3v3h-3zM52 104h3v3h-3zM182 88h3v3h-3zM34 134h3v3h-3zM70 78h2v2h-2z"/></g>
    <g transform="rotate(8 130 145)"><path d="M157 78h7v18h-7z" fill="#c9c3d8"/><rect x="94" y="84" width="72" height="62" rx="9" fill="#f3d3de" stroke="#8d6b86" stroke-width="2"/><rect x="102" y="92" width="56" height="45" rx="2" fill="#bfe0e4" stroke="#6d8f9b" stroke-width="2"/><path d="M116 104h28v20h-28z" fill="#fff" stroke="#6d8f9b" stroke-width="2"/><path d="m116 104 14 12 14-12" fill="none" stroke="#6d8f9b" stroke-width="2"/>
    <rect x="97" y="146" width="66" height="7" fill="#b98da6"/><rect x="94" y="152" width="72" height="66" rx="9" fill="#f3d3de" stroke="#8d6b86" stroke-width="2"/><circle cx="130" cy="167" r="8" fill="#fff" stroke="#b98da6" stroke-width="2"/><g fill="#fff"><rect x="102" y="180" width="16" height="7" rx="3"/><rect x="122" y="180" width="16" height="7" rx="3"/><rect x="142" y="180" width="16" height="7" rx="3"/><rect x="102" y="191" width="16" height="7" rx="3"/><rect x="122" y="191" width="16" height="7" rx="3"/><rect x="142" y="191" width="16" height="7" rx="3"/><rect x="102" y="202" width="16" height="7" rx="3"/><rect x="122" y="202" width="16" height="7" rx="3"/><rect x="142" y="202" width="16" height="7" rx="3"/></g></g>` },
  { alt: '이어폰이 꽂힌 MP3 플레이어', ink: '#6b3f4c', note: ['이어폰 한쪽은', '너 줄게...'], sticker: ['128MB', '30곡 가득'], mood: '♪ 무한반복 중', art: `
    <path fill="#f5cfd3" d="M0 0h200v224H0z"/><g fill="#f9e0df"><circle cx="30" cy="110" r="22"/><circle cx="178" cy="84" r="15"/><circle cx="176" cy="206" r="26"/></g>
    <path d="M128 98c0-30-54-22-70 6s6 42-12 52M128 98c10-26 46-18 48 8s-12 24-6 42" fill="none" stroke="#fff" stroke-width="4"/><g fill="#fff" stroke="#c9959d" stroke-width="2"><circle cx="45" cy="158" r="8"/><circle cx="171" cy="152" r="8"/></g>
    <g transform="rotate(-6 122 156)"><rect x="92" y="98" width="62" height="112" rx="14" fill="#7fb7c4" stroke="#4d8593" stroke-width="2"/><path d="M99 112c0-6 3-8 8-8" fill="none" stroke="#d5eef2" stroke-width="3"/><rect x="101" y="114" width="44" height="34" rx="3" fill="#e4f2c9" stroke="#4d8593" stroke-width="2"/><path d="M107 122h24M107 128h16" stroke="#5f7d4c" stroke-width="2"/><path d="M107 142v-5m5 5v-9m5 9v-6m5 6v-10m5 10v-4m5 4v-8" stroke="#5f7d4c" stroke-width="3"/><circle cx="123" cy="177" r="19" fill="#fff" stroke="#4d8593" stroke-width="2"/><path d="m119 170 11 7-11 7z" fill="#e58a5c"/></g>` },
  { alt: '비 오는 밤 창가의 커피', ink: '#eef6fa', note: ['비가 오면', '생각나는 사람...'], sticker: ['센치한', '하루... ☂'], mood: '☂ 센치함', art: `
    <path fill="#54707f" d="M0 0h200v224H0z"/><path fill="#6b8896" d="M20 78h160v112H20z"/><path fill="#48626f" d="M20 190v-42h24v-16h26v28h22v-40h28v30h20v-18h26v58z"/><g fill="#ffdf94"><path d="M50 140h5v6h-5zM60 150h5v6h-5zM98 128h6v7h-6zM109 142h6v7h-6zM146 140h5v6h-5zM155 156h5v6h-5z"/></g>
    <g stroke="#c7dde6" stroke-width="2" opacity=".75"><path d="m34 88-5 13M62 96l-5 13M88 84l-5 13M112 98l-5 13M140 86l-5 13M168 98l-5 13M46 122l-5 13M80 116l-5 13M132 120l-5 13M172 134l-5 13M36 158l-5 13M126 160l-5 13"/></g>
    <path d="M20 78h160v112H20zM100 78v112" fill="none" stroke="#e9dcc6" stroke-width="6"/><path fill="#cdb18a" d="M0 190h200v34H0z"/><path d="M176 172h9a8 8 0 0 1 0 17h-9" fill="none" stroke="#f6eee2" stroke-width="5"/><path d="M138 164h38v26a11 11 0 0 1-11 11h-16a11 11 0 0 1-11-11z" fill="#f6eee2"/><path d="M142 168h30v4h-30z" fill="#7a5640"/><path d="M150 158c-5-6 5-8 0-15m13 15c-5-6 5-8 0-15" fill="none" stroke="#f6eee2" stroke-width="2.5" opacity=".8"/>` },
  { alt: '직접 녹음한 카세트테이프', ink: '#74472c', note: ['라디오에서 녹음한', '너에게 주는 노래'], sticker: ['TO. 너', 'FROM. 나'], mood: '★ 설레는 중', art: `
    <path fill="#f4dba9" d="M0 0h200v224H0z"/><path d="M0 96 200 60v22L0 118zM0 140l200-36v22L0 162z" fill="#efcb8c"/>
    <g transform="rotate(-9 112 142)"><rect x="38" y="94" width="150" height="98" rx="8" fill="#5b8b8d" stroke="#36595d" stroke-width="2"/><rect x="50" y="104" width="126" height="62" rx="4" fill="#fff8e5"/><path d="M50 108a4 4 0 0 1 4-4h118a4 4 0 0 1 4 4v10H50z" fill="#e9875d"/><path d="M60 126h106" stroke="#cbbd9f"/><path d="M61 112c5-4 6 4 11 0s6 4 11 0 6 4 11 0" fill="none" stroke="#fff" stroke-width="2"/><rect x="72" y="132" width="82" height="26" rx="13" fill="#40363a"/><g fill="#f4ead6" stroke="#40363a" stroke-width="3"><circle cx="87" cy="145" r="9"/><circle cx="139" cy="145" r="9"/></g><path d="M101 145h24" stroke="#a7674a" stroke-width="10"/><path d="m72 192 7-18h68l7 18z" fill="#48757a"/></g>
    <path d="M180 196c-9-7-13-11-13-16a6 6 0 0 1 13-2 6 6 0 0 1 13 2c0 5-4 9-13 16z" fill="#dc6b6b"/>` },
  { alt: '노을 지는 골목과 전봇대', ink: '#5f3340', note: ['학교 끝나고 같이', '걷던 그 길...'], sticker: ['그리운', '그 시절'], mood: '☆ 그리움', art: `
    <path fill="#f8c79c" d="M0 0h200v224H0z"/><path fill="#f3a987" d="M0 104h200v120H0z"/><path fill="#e48f82" d="M0 142h200v82H0z"/><circle cx="118" cy="142" r="30" fill="#fff0c4"/>
    <path fill="#94596b" d="M0 224v-62l24-14 26 14v-8h30v18h44v-12l24-14 24 14h28v64z"/><g fill="#ffe09a"><path d="M16 172h8v9h-8zM60 164h8v9h-8zM142 168h8v9h-8zM154 168h8v9h-8zM184 172h8v9h-8z"/></g>
    <path fill="#6d4356" d="M172 78h6v146h-6zM156 90h38v4h-38zM160 104h30v4h-30z"/><path d="M0 98c60 22 110 14 158-6M0 116c60 18 110 10 162-10M192 92l8 3M188 106l12 4" fill="none" stroke="#6d4356" stroke-width="1.5"/><path fill="#7c4a5e" d="M0 206h200v18H0z"/>
    <g fill="#4e3042"><circle cx="112" cy="184" r="5"/><path d="M107 190h10v14h-2v10h-6v-10h-2z"/><circle cx="130" cy="186" r="5"/><path d="M125 192h10l2 13h-3v9h-6v-9h-5z"/></g>` },
];

// 유저 홈의 기본값. 아직 아무것도 꾸미지 않은 상태로 보인다
const EMPTY_COVER = { alt: '비어 있음', ink: '#8b938d', note: ['아직 사진이', '없어요'], sticker: [], mood: '· · ·', art: `
    <path fill="#eef0ea" d="M0 0h200v224H0z"/><path d="M34 84h132v106H34z" fill="none" stroke="#c3cac2" stroke-width="2.5" stroke-dasharray="7 6"/><g fill="none" stroke="#b4bdb4" stroke-width="3" stroke-linejoin="round"><path d="M74 122h13l5-8h16l5 8h13v36H74z"/><circle cx="100" cy="139" r="10"/></g>` };

// 관리자 홈에 들어갈 때마다 바뀌는 미니홈피 문구. 자기소개는 두 줄씩이고, 왼쪽 틀이 좁으니 한 줄은 12자 안팎으로 쓴다
const MOODS = {
  covers: COVERS,
  homeCovers: [EMPTY_COVER, ...COVERS], // 유저가 고르는 목록. 0번이 기본값
  decor: DECOR, // 유저가 하나하나 꾸미는 방
  minimi: MINIMI, // 유저가 부위마다 꾸미는 캐릭터
  mascot: MASCOT, // 뽑기를 안내하는 마스코트
  goods: GOODS, // 솔방울로 뽑는 물건
  friends: true, // 친구(신청, 홈 방문, 방에 캐릭터 두고 오기)를 보일지
  musicHomes: true, // 대표곡·추억 한마디와 서로 두고 가는 노래
  spins: false, // 꾸미기 아이템 뽑기를 보일지. 숨긴 동안에도 솔방울은 쌓인다
  titles: ['그땐그랬지', '그 시절 우리', '추억 소환 중', '퍼가요~♡', '나랑 일촌 맺을래?', '라떼는 말이야', '도토리 다섯 개만', '오늘 투데이 몇이야?', '너의 BGM은 뭐니?', '있잖아... 보고 싶어'],
  flow: [
    '퍼가요~♡', '일촌 신청 받아 주세요 ^-^', '투데이 올려 주고 가요~', '방명록 안 남기고 가면 미워할 거예요 ㅠ_ㅠ', '도토리 5개만 선물해 주세요 ♡',
    '난 ㄱㅏ끔... 눈물을 흘린ㄷㅏ...', '파도 타고 왔어요~ 사진첩 구경하고 가요!', '우리 일촌명 뭘로 할까? ♥', '오늘 BGM 바꿨어요. 꼭 듣고 가세요 ♪', '★ⓑⓔⓢⓣ ⓕⓡⓘⓔⓝⓓ★ 우리 우정 뽀에버',
    '비공개 다이어리... 일촌만 보세요', '스크랩해 갈게요~ 출처는 꼭 남길게요!', '내 방 새로 꾸몄어요. 놀러 오세요 >_<', '지금 접속 중인 일촌이 없습니다... ㅠㅠ',
  ],
  // 관리자 상단멘트: 가게 이름 아래. 어른이 된 지금의 우리가 서로에게 건네는 말. 40자를 넘기지 않는다
  shopTops: [
    '다들 잘 살고 있지? 힘들어도 그때 그 노래 들으면서, 오늘도 같이 열심히 살자.', '야자 끝나고 듣던 그 노래, 이제는 퇴근길에 듣는다. 오늘도 고생했어.', '도토리 아껴 BGM 사던 우리가 벌써 어른이래. 그래도 참 잘 컸다, 우리.',
    '알 떨어질까 봐 문자 아껴 쓰던 우리. 오늘은 안부 한 통 먼저 보내 볼까?', '노래방 한 시간이면 다 풀리던 때처럼, 오늘은 노래 한 곡에 털어 버리자.', 'CD 한 장 사려고 용돈 모으던 마음으로, 오늘 하루도 차곡차곡 살아 보자.',
    '그땐 어른이 되면 다 쉬울 줄 알았지. 몰라도 괜찮아, 다들 그렇게 살아.', '친구야, 너도 어디선가 이 노래 듣고 있지? 우리 지치지 말고 오래 가자.', '컵떡볶이 하나에 행복했던 우리잖아. 오늘도 작은 걸로 한 번 웃자.', '한 곡만 듣고 다시 힘내자. 그 시절 우리가 지금의 우리를 응원해.',
  ],
  // 관리자 메인멘트: 1990년생의 중·고교 시절(2003~2008년)을 우선한다.
  // 짧은 혼잣말이나 친구에게 건네는 말. 문답이나 두 줄 구성을 강요하지 않는다.
  // 각 항목은 렌더러가 줄별로 표시하는 배열이며, 한 문장이면 한 항목만 넣는다.
  shopLeads: [
    ["집에 가면 버디 켜"],
    ["걔 들으라고 바꾼 BGM"],
    ["일촌평 썼다 지웠다 하는 중"],
    ["투데이 하나 올랐는데 혹시 걘가"],
    ["도토리 생기면 이 노래부터 사야지"],
    ["문자 온 줄 알고 괜히 폰 열어봄"],
    ["책상 밑으로 문자 보내다 걸림"],
    ["알 없어서 답장 못 하는 거임"],
    ["인터넷 버튼 잘못 눌러서 식겁함"],
    ["엠피 건전지 매점에서 팔던가"],
    ["이어폰 줄 소매로 빼면 안 보임"],
    ["노래 제목 몰라서 가사로 검색 중"],
    ["버즈 노래는 일단 예약하고 봄"],
    ["노래방 서비스 아직 안 주셨는데"],
    ["테일즈위버 켜놓고 노래만 듣는 중"],
    ["카트 한 판만 하고 학원 감"],
    ["메이플 켜면 일단 친구 접속부터 봄"],
    ["피방에서 마주치면 학원 얘기 금지"],
    ["교과서 안에 만화책 끼워놓음"],
    ["데스노트 빌려간 사람 내일 가져와"],
    ["나루토 어디까지 봤는지 헷갈림"],
    ["이누야샤 시작하기 전에 집 가야 됨"],
    ["귀여니 소설 읽다 밤샜다"],
    ["늑대의 유혹 보고 우산 씬만 생각남"],
    ["해리포터 새 책 빌리는 순서 정함"],
    ["야자 끝나고 먹는 삼각김밥"],
    ["체육복 빌렸다가 내 것도 빌려줌"],
    ["명찰 떼고 매점 가도 다 알아봄"],
    ["캔모아 토스트 한 번만 더 시키자"],
    ["수학여행 버스 맨 뒷자리 찜"],
  ],
  diary: [
    ['오늘은 왠지', '혼자이고 싶은 날...'], ['괜찮아... 나는', '원래 혼자였으니까'], ['아프니까... 웃는 거ㅇF', '울면 지는 거니까'], ['비 오는 날엔', '이어폰 한쪽씩...'], ['사랑이란 건...', '원래 이런 건가요?'],
    ['잊은 줄 알았는데', 'BGM 때문에 망했다...'], ['내 마음은 지금', '★공사 중★ 출입 금지'], ['세상에 단 하나뿐인', '나는 나야... 훗'], ['너의 투데이에', '오늘도 ㄴHㄱㅏ 있어'], ['추억은 원래...', '아픈 만큼 예쁜 거야'],
    ['친구야 우리 우정', '영원히 뽀에버 ♥'], ['새벽 두 시 감성...', '내일이면 지울 거야'],
    ['다들 잘 살고 있지?', '나도 잘 버티는 중'], ['그때 그 꼬맹이들이', '벌써 어른이 됐네'], ['힘들 땐 그 노래', '한 곡만 듣고 가자'],
  ],
  sign: [
    ['방명록 필수!', '눈팅만 하면 미워 ㅠ'], ['일촌 신청 환영 ♡', '일촌평도 남겨 줘요'], ['퍼갈 땐 댓글 필수', '불펌은 싫어요 -_-^'], ['도토리 선물은', '언제나 환영 >_<'], ['시크한 척하지만', '알고 보면 여린 ㄴㅏ'], ['문자는 짧게', '알 부족해요 ㅠ_ㅠ'],
    ['버디버디 접속 중', '쪽지 보내 줘요 ~♪'], ['사진첩은 일촌 공개', '궁금하면 신청해요'], ['혈액형 비밀...', '맞혀 보든가 ㅋ'], ['싸이 감성 충전 중', '건드리지 마시오...'], ['오늘의 기분', '흐림... 가끔 맑음 ♪'], ['파도타기 환영', '흔적은 남기고 가기'],
    ['오늘도 고생했어', '내일도 같이 힘내자'], ['퇴근길엔 역시', '그 시절 그 노래 ♪'],
  ],
};

export const GAME = {
  moods: MOODS,
  title: 'solsolSong 솔솔노래',
  expandRecent: true,
  joinNote: '♫ 닉네임을 정하면 내 미니홈피가 생겨요. 음악을 뽑고 나만의 방을 꾸며 보세요.',
  song: (card) => ({ video: card.video, start: card.start }), // 10연 결과에서 틀 노래
  accounts: true, // 메일 가입. 보내는 메일의 비밀 값이 서버에 있어야 한다(README)
  ticket: ['알', '개'], // 화면에서 뽑기권을 부르는 말. 문자 보내던 그 시절의 '알'
  freshTickets: true, // 새로 시작하면 뽑기권을 처음처럼 30장으로 채운다
  wishes: true, // 노래 추가 요청을 받는다
  votes: true, // 등급 올림·내림 요청을 받는다
  stage: {
    message: '다시, 그 노래를 만나는 순간', special: '오래 기다린 우리의 명곡', time: [2600, 4400],
    object: TAPE, // 메인의 붐박스 대신 뽑혀 나온 카세트를 보여 준다
    extra: `<div class="deck-scene">
      <div class="deck-caption"><span>SOLSOL / MEMORY ARCHIVE</span><b>ANALOG STEREO</b></div>
      <div class="deck-shelf">${SPINES.map((color, i) => `<i style="--spine:${color};--n:${i}"${i === 4 ? ' class="chosen"' : ''}><span>${String(i + 1).padStart(2, '0')}</span></i>`).join('')}</div>
      <div class="deck-aura"></div><div class="deck-orbit"></div>
      <div class="deck-machine">
        <div class="deck-brand">SOLSOL <small>STEREO CASSETTE DECK</small></div>
        <div class="deck-face"><div class="deck-speaker"></div>
          <div class="deck-window"><span class="deck-reel"></span><i></i><span class="deck-reel"></span><b>AUTO REVERSE</b></div>
          <div class="deck-display"><span>PLAY</span><b>90:00</b><div>${Array.from({ length: 9 }, (_, i) => `<i style="--n:${i}"></i>`).join('')}</div></div>
        </div>
        <div class="deck-keys"><i>REW</i><i>PLAY ▸</i><i>PAUSE</i><i>EJECT</i></div>
      </div>
      <div class="deck-card"><span>SOLSOL ARCHIVE</span><div class="deck-card-disc"></div><b>그때의 한 곡</b><small>MY MEMORY / SIDE A</small></div>
      <div class="deck-master">ORIGINAL MASTER<span>기다려 온 그 순간</span></div>
      <div class="deck-readout"><span>당신의 추억을 고르는 중</span><span>테이프를 플레이어에 넣는 중</span><span>다시, 그 시절로</span></div>
      <div class="deck-progress"><i></i></div>
      <div class="deck-phase"><span>01 SELECT</span><span>02 PLAY</span><span>03 REVEAL</span></div>
    </div>`,
  },
  line: (card) => `${card.by} · ${card.year}년`,
  alt: (card) => `${card.by} ${card.name}`,
  photos: (card) => ['maxresdefault', 'sddefault', 'hqdefault'].map((size) => ({ src: `https://i.ytimg.com/vi/${card.video}/${size}.jpg`, focus: `${card.focus ?? 50}% 50%` })),
  credits: (card) => [{ text: `사진 출처: 유튜브 ${card.credit}` }],
  link: (card) => ['노래 듣기', `https://www.youtube.com/watch?v=${card.video}`],
  searchText: (card) => card.name + (card.alias ?? '') + card.by, // alias: 영어 제목을 한글로 읽은 것
  sort: (a, b) => a.year - b.year,
};
