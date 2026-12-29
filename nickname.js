// 닉네임 규칙. 서버가 등록할 때 검사하므로 화면을 거치지 않아도 피할 수 없다.
// 막는 말을 더하려면 아래 목록에 적는다. 새로 막아도 이미 등록된 닉네임은 바뀌지 않는다.

// 어디에 들어 있어도 막는 한글: 욕설, 성적인 말, 혐오 표현, 운영자 사칭
const KOREAN = `
시발 씨발 씨팔 시팔 쉬발 씨빨 시빨 씨바 시바새 씹 십새 십창 병신 븅신 빙신 병쉰 지랄 염병 개새 개색 개년 개놈 개같 개소리 새끼 쌔끼 쉐끼 새키 좆 좇 존나 졸라 존내 엿먹
미친년 미친놈 썅 쌍년 쌍놈 느금 니애미 니에미 니미럴 애미 에미뒤 애비뒤 엠창 앰창 후레 닥쳐 꺼져 죽어 뒤져 뒈져 자살 살인 창녀 창놈 창년 걸레 화냥 잡년 잡놈 호로
섹스 섹쓰 쎅 색스 섹파 섹시 야동 야사 야설 포르노 자위 딸딸 딸치 떡치 떡방 보지 뷰지 봊 자지 쥬지 잦이 잠지 고추빨 꼬추 불알 부랄 음경 음부 음란 음탕 귀두 클리토 질싸 정액 사정해 오르가 유두 젖꼭 젖가슴 젖탱 찌찌 가슴만 빨통 슴가 엉덩이 궁뎅이 빤스 팬티 노브라 알몸 나체 누드 노출증 변태 발기 애무 후장 항문 펠라 사까시 오랄 쓰리썸 스와핑 조건만남 원조교제 성매매 성인방송 강간 윤간 성폭 성추행 몰카 로리 쇼타 근친 수간 콘돔 딜도 자궁 창부 매춘
한남충 김치녀 된장녀 맘충 급식충 틀딱 메갈 일베 노알라 운지해 홍어 전라디언 짱깨 짱개 쪽바리 쪽발 깜둥 흑형 게이새 똥꼬충 장애인 애자새 정신병 나치 히틀러
마약 필로폰 대마초 도박 토토 카지노
관리자 운영자 운영진 개발자 공식계정 어드민 밈워리어
`.trim().split(/\s+/);

// 위 말이 우연히 들어가는 평범한 말. 이것을 먼저 지우고 검사한다.
const KOREAN_OK = '안보지 못보지 해보지 가보지 와보지 써보지 먹어보지 놀아보지 보지마 보지말 자지마 자지말 안자지 못자지 도토토 토토로 알로리 칼로리 글로리 호로록 호로롱 졸라맨 시바견 쇼타임 로리타임 걸레질 물걸레 자위대 화살인 죽어라공부 나치킨 마약김밥'.split(' ');

// 자음만 쓴 욕. 자음·모음만 이어 쓴 부분에서 찾는다.
const JAMO = 'ㅅㅂ ㅆㅂ ㅆㅃ ㅂㅅ ㅄ ㅈㄹ ㅈㄴ ㅈ같 ㅈ까 ㄱㅅㄲ ㅅㄲ ㅆㄴ ㄴㄱㅁ ㄴㅇㅁ ㅁㅊㄴ ㄲㅈ ㅗㅗ ㅅㅅㅎ ㅂㅈ ㅍㄹㄴ'.split(' ');

// 어디에 들어 있어도 막는 영문
const ENGLISH = 'fuck fuk fck shit bitch cunt pussy penis vagina dick cock porn hentai sex boob nipple whore slut nigger nigga niga faggot retard rape rapist blowjob handjob masturb orgasm jizz dildo milf horny nude naked onlyfans pedo hitler nazi kkk xvideo pornhub sibal ssibal sibar ssival byungsin gaesaek jiral jonna admin operator moderator memewarrior official'.split(' ');
// 다른 낱말에 흔히 들어가서 닉네임 전체가 이 말일 때만 막는 영문
const ENGLISH_WHOLE = 'ass asshole anal anus tit tits cum fag gay hoe hoes av bj gm sm root system staff kill die'.split(' ');
const ENGLISH_OK = 'essex sussex middlesex cocktail peacock hancock cockpit dickens dickson scunthorpe grape drape therapist trapeze'.split(' ');

const LEAD = [...'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'];
const VOWEL = [...'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ'];
const TAIL = ['', ...'ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ'];
// 글자를 자음과 모음으로 푼다: '시발' → 'ㅅㅣㅂㅏㄹ'
const spread = (text) => [...text].map((char) => {
  const code = char.charCodeAt() - 0xac00;
  return code < 0 || code > 11171 ? char : LEAD[Math.floor(code / 588)] + VOWEL[Math.floor(code % 588 / 28)] + TAIL[code % 28];
}).join('');
const without = (text, words) => words.reduce((rest, word) => rest.replaceAll(word, ' '), text);
const SPREAD = KOREAN.map(spread);

function isBlocked(nick) {
  const lower = nick.toLowerCase();
  // 사이에 숫자나 영문을 끼운 것도 찾는다: '시1발', '병x신'
  const korean = without(lower.replace(/[^가-힣ㄱ-ㅎㅏ-ㅣ]/g, ''), KOREAN_OK);
  if (KOREAN.some((word) => korean.includes(word))) return true;
  if (JAMO.some((word) => korean.includes(word))) return true;
  // 낱자를 섞어 쓴 것은 전부 풀어서 견준다: 'ㅅㅣ발'
  if (/[ㄱ-ㅎㅏ-ㅣ]/.test(korean) && SPREAD.some((word) => spread(korean).includes(word))) return true;
  // 숫자를 글자 대신 쓴 것도 바꿔서 견준다: 's3x', 'fu2ck'
  const swapped = lower.replace(/[01345]/g, (n) => ({ 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's' })[n]);
  return [swapped, lower].some((text) => {
    const english = without(text.replace(/[^a-z]/g, ''), ENGLISH_OK);
    return ENGLISH.some((word) => english.includes(word)) || ENGLISH_WHOLE.includes(english.trim());
  });
}

// 쓸 수 있으면 { nick }, 아니면 { error: 'format' | 'blocked' }
export function checkNick(value) {
  const nick = typeof value === 'string' ? value.normalize('NFC').trim() : '';
  if (!/^[가-힣ㄱ-ㅎㅏ-ㅣa-zA-Z0-9]{1,10}$/.test(nick)) return { error: 'format' };
  return isBlocked(nick) ? { error: 'blocked' } : { nick };
}
