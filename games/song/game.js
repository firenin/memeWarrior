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

// 미니룸. 색(colors)은 object.svg의 변수를 바꾸고, view는 창밖, table은 책상 위, prop은 화분 자리에 그린다. 빠진 것은 원래 그림을 쓴다
const ROOMS = [
  { name: '음악이 흐르는 나의 작은 방' },
  { name: '잠 안 오는 새벽 두 시...', colors: { wall: '#8f8fb5', wall2: '#8080a8', floor: '#a08a84', sky: '#2f3560', hill: '#414a72', curtain: '#6c5f92', sofa: '#b9a9d0', sofa2: '#9c8bbb', sofa3: '#8272a3', shirt: '#7fa7c9' },
    view: '<circle cx="83" cy="63" r="6" fill="#ffeeb0"/><path fill="#fff6cf" d="M50 74h2v2h-2zM60 82h2v2h-2zM75 78h2v2h-2zM54 90h1.5v1.5H54z"/>',
    prop: '<circle cx="261" cy="112" r="17" fill="#ffe9a0" opacity=".22" shape-rendering="auto"/><path fill="#6a5a6c" d="M260 118h3v26h-3zM254 143h15v4h-15z"/><path fill="#ffe6a3" d="M255 104h13v3h2v4h2v7h-21v-7h2v-4h2z"/>' },
  { name: '비 오는 날엔 이불 밖이 위험해', colors: { wall: '#d3dedf', wall2: '#c4d1d4', floor: '#c4ad90', sky: '#8ba3b0', hill: '#76948d', curtain: '#8fa9b4', sofa: '#e5d3ac', sofa2: '#d3bc8c', sofa3: '#b99f6e', shirt: '#e2bd4f' },
    view: '<path d="m52 70-3 9M62 72l-3 9M74 62l-3 9M85 62l-3 9M93 52l-3 9M56 90l-3 9M80 82l-3 9M92 74l-3 9M47 82l-3 9" stroke="#e6f1f5" stroke-width="1.3"/>',
    prop: '<path fill="#6f8790" d="M254 128h15v18h-15z"/><path fill="#8ea5ad" d="M254 128h15v3h-15z"/><path fill="#d96f62" d="M256 110h5v18h-5zM257 106h3v4h-3z"/><path fill="#e6bd52" d="M263 113h4v15h-4z"/><path fill="#6b5140" d="M257 100h2v6h-2zM259 99h4v2h-4z"/>' },
  { name: '버디버디 접속 중... 쪽지 주세요', colors: { wall: '#dce8c8', wall2: '#cfddb9', floor: '#d3b283', sky: '#f6c99a', hill: '#d9917c', curtain: '#e8b45e', sofa: '#f1b98f', sofa2: '#e19e70', sofa3: '#c78255', shirt: '#6fa58a' },
    view: '<circle cx="82" cy="70" r="7" fill="#fff0bd"/>',
    table: '<path d="m172 110 24 10v24l-24-10z" fill="#e9e3d2" stroke="#a89f8a"/><path d="m196 120 14-6v22l-14 8z" fill="#cbc3ae" stroke="#a89f8a"/><path d="m172 110 14-6 24 10-14 6z" fill="#f6f1e4" stroke="#a89f8a"/><path d="m175 115 18 7.5v15L175 130z" fill="#5aa0c4" stroke="#7f8a88"/><path d="m178 120 9 4m-9 1 12 5m-12 0 7 3" stroke="#fff" stroke-width="1.6"/><path d="m160 131 21 9 7-3-21-9z" fill="#f6f1e4" stroke="#a89f8a"/>' },
  { name: '첫눈 오면 만나기로 했잖아', colors: { wall: '#f0dcd6', wall2: '#e7cfc8', floor: '#c9a988', sky: '#a9bdd3', hill: '#f4f8fb', curtain: '#b85c5c', sofa: '#a9c7ae', sofa2: '#8db094', sofa3: '#739679', shirt: '#c8544f' },
    view: '<g fill="#fff"><circle cx="52" cy="74" r="1.7"/><circle cx="60" cy="84" r="1.5"/><circle cx="65" cy="68" r="1.7"/><circle cx="76" cy="75" r="1.6"/><circle cx="84" cy="58" r="1.7"/><circle cx="91" cy="68" r="1.5"/><circle cx="80" cy="66" r="1.3"/><circle cx="48" cy="90" r="1.5"/></g>',
    prop: '<path fill="#8a6547" d="M259 142h6v7h-6z"/><path fill="#5f9070" d="M260 104h4v5h3v5h3v5h-2v4h4v6h-2v4h4v8h-24v-8h4v-4h-2v-6h4v-4h-2v-5h3v-5h3z"/><path fill="#ffd966" d="M260 99h4v5h-4z"/><path fill="#e0685f" d="M257 116h3v3h-3zM264 125h3v3h-3zM254 134h3v3h-3z"/><path fill="#f6e3a4" d="M264 114h3v3h-3zM257 127h3v3h-3zM266 135h3v3h-3z"/>' },
  { name: '도토리 다 털어서 도배했어요 ♡', colors: { wall: '#fadce2', wall2: '#f4cdd6', floor: '#e2c3a4', sky: '#c3e4ee', hill: '#f3adc0', curtain: '#ee9db0', sofa: '#fff1f3', sofa2: '#f7cfd8', sofa3: '#e3a9b7', shirt: '#b18fd0' },
    view: '<g fill="#f6a9bf"><path d="M52 74h3v2h-3zM63 78h3v2h-3zM74 66h3v2h-3zM86 58h3v2h-3zM90 72h3v2h-3zM56 88h3v2h-3z"/></g>',
    table: '<path d="m178 124 14 6 12-5-14-6z" fill="#fff" stroke="#d99fae"/><path d="m178 124 14 6v9l-14-6zM192 130l12-5v9l-12 5z" fill="#ffe3ea" stroke="#d99fae"/><path d="m183 121 14 6" stroke="#e8748f" stroke-width="2.5"/><path d="M191 116v-7" stroke="#e8748f"/><path d="M191 109c-2-3-1-4 0-4s2 1 0 4z" fill="#ffc64d" stroke="none"/>',
    prop: '<path d="M262 142c-3-12 3-20 0-32M258 142c-1-10-4-14-6-22" fill="none" stroke="#c78a9a"/><path fill="#ef7d98" d="M256 92h4v2h4v-2h4v2h3v8h-2v3h-3v3h-3v3h-2v-3h-3v-3h-3v-3h-2v-8h3z"/><path fill="#a9cfe6" d="M247 106h8v2h2v8h-2v3h-8v-3h-2v-8h2z"/><path fill="#d99fae" d="M255 140h12v7h-12z"/>' },
];

// 새로고침할 때마다 바뀌는 미니홈피 문구. 자기소개는 두 줄씩이고, 왼쪽 틀이 좁으니 한 줄은 12자 안팎으로 쓴다
const MOODS = {
  covers: COVERS,
  rooms: ROOMS,
  titles: ['그땐그랬지', '그 시절 우리', '추억 소환 중', '퍼가요~♡', '나랑 일촌 맺을래?', '라떼는 말이야', '도토리 다섯 개만', '오늘 투데이 몇이야?', '너의 BGM은 뭐니?', '있잖아... 보고 싶어'],
  flow: [
    '퍼가요~♡', '일촌 신청 받아 주세요 ^-^', '투데이 올려 주고 가요~', '방명록 안 남기고 가면 미워할 거예요 ㅠ_ㅠ', '도토리 5개만 선물해 주세요 ♡',
    '난 ㄱㅏ끔... 눈물을 흘린ㄷㅏ...', '파도 타고 왔어요~ 사진첩 구경하고 가요!', '우리 일촌명 뭘로 할까? ♥', '오늘 BGM 바꿨어요. 꼭 듣고 가세요 ♪', '★ⓑⓔⓢⓣ ⓕⓡⓘⓔⓝⓓ★ 우리 우정 뽀에버',
    '비공개 다이어리... 일촌만 보세요', '스크랩해 갈게요~ 출처는 꼭 남길게요!', '미니룸 새로 꾸몄어요. 놀러 오세요 >_<', '지금 접속 중인 일촌이 없습니다... ㅠㅠ',
  ],
  diary: [
    ['오늘은 왠지', '혼자이고 싶은 날...'], ['괜찮아... 나는', '원래 혼자였으니까'], ['아프니까... 웃는 거ㅇF', '울면 지는 거니까'], ['비 오는 날엔', '이어폰 한쪽씩...'], ['사랑이란 건...', '원래 이런 건가요?'],
    ['잊은 줄 알았는데', 'BGM 때문에 망했다...'], ['내 마음은 지금', '★공사 중★ 출입 금지'], ['세상에 단 하나뿐인', '나는 나야... 훗'], ['너의 투데이에', '오늘도 ㄴHㄱㅏ 있어'], ['추억은 원래...', '아픈 만큼 예쁜 거야'],
    ['친구야 우리 우정', '영원히 뽀에버 ♥'], ['새벽 두 시 감성...', '내일이면 지울 거야'],
  ],
  sign: [
    ['방명록 필수!', '눈팅만 하면 미워 ㅠ'], ['일촌 신청 환영 ♡', '일촌평도 남겨 줘요'], ['퍼갈 땐 댓글 필수', '불펌은 싫어요 -_-^'], ['도토리 선물은', '언제나 환영 >_<'], ['시크한 척하지만', '알고 보면 여린 ㄴㅏ'], ['문자는 짧게', '알 부족해요 ㅠ_ㅠ'],
    ['버디버디 접속 중', '쪽지 보내 줘요 ~♪'], ['사진첩은 일촌 공개', '궁금하면 신청해요'], ['혈액형 비밀...', '맞혀 보든가 ㅋ'], ['싸이 감성 충전 중', '건드리지 마시오...'], ['오늘의 기분', '흐림... 가끔 맑음 ♪'], ['파도타기 환영', '흔적은 남기고 가기'],
  ],
};

export const GAME = {
  moods: MOODS,
  title: 'songWarrior',
  expandRecent: true,
  joinNote: '♫ 10곡을 뽑으면 노래가 재생될 수 있어요. 조용한 곳이라면 소리를 확인해 주세요.',
  song: (card) => ({ video: card.video, start: card.start ?? 0 }), // 10연 결과에서 틀 노래
  wishes: true, // 노래 추가 요청을 받는다
  votes: true, // 등급 올림·내림 요청을 받는다
  stage: {
    message: '그 시절의 한 곡을 꺼내는 중…', special: '나만 간직하고 싶은 명곡이에요!', time: [2300, 3600],
    object: TAPE, // 메인의 붐박스 대신 뽑혀 나온 카세트를 보여 준다
    extra: `<div class="mix-head"><span>MY MUSIC ROOM / SONGWARRIOR</span><b>STEREO</b></div>
      <div class="rack">${SPINES.map((color, i) => `<i style="--c:${color}"${i === 4 ? ' class="pick"' : ''}></i>`).join('')}</div>
      <div class="mix-meter">${Array.from({ length: 18 }, (_, i) => `<i style="--i:${(i * 7) % 18}"></i>`).join('')}</div>
      <div class="mix-phases"><span>01 SELECT</span><span>02 LOADING</span><span>03 READY</span></div>`,
  },
  line: (card) => `${card.by} · ${card.year}년`,
  alt: (card) => `${card.by} ${card.name}`,
  photos: (card) => ['maxresdefault', 'sddefault', 'hqdefault'].map((size) => ({ src: `https://i.ytimg.com/vi/${card.video}/${size}.jpg`, focus: `${card.focus ?? 50}% 50%` })),
  credits: (card) => [{ text: `사진 출처: 유튜브 ${card.credit}` }],
  link: (card) => ['노래 듣기', `https://www.youtube.com/watch?v=${card.video}`],
  searchText: (card) => card.name + card.by,
  sort: (a, b) => a.year - b.year,
};
