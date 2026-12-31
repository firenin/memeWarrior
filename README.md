# memeWarrior

2026 올해의 이슈를 카드로 뽑아 모으는 무료 웹 게임. 닉네임, 뽑기, 콜렉션은 Cloudflare Pages Function(`functions/api/game.js`)과 D1이 맡는다.

- 실행: `npm run dev` 후 http://localhost:5173
- `npm run dev`는 서버 기능까지 메모리 DB로 흉내 낸다. 끄면 닉네임과 기록이 사라진다.
- DB 구조를 바꾸면 `migrations/`에 파일을 추가하고 배포 전에 `npx wrangler d1 migrations apply memewarrior-stats --remote`를 실행한다.
- 배포: `npm run build` 후 `npx wrangler pages deploy --branch main`
- 테스트: `npm test`
- 카드 목록: `data/memes.json`. 사진은 `video`(유튜브 영상 id)의 썸네일을 유튜브에서 불러온다. `focus`는 얼굴의 가로 위치(%), 세로 영상은 `vertical: true`, `credit`은 업로더 이름이다.
- 썸네일은 최대 해상도 → 표준 해상도 → 고품질 순서로 재시도한다.
- SSR 7장은 모두 `animation`에 지정한 GIF 직접 주소를 썸네일로 쓴다. `animationFocus`로 구도를 조정하고 `animationCredit`·`animationSource`로 출처를 표시한다. 움짤을 불러오지 못하면 유튜브 정지 썸네일을 쓴다. 기기의 ‘동작 줄이기’ 설정에서도 움짤은 보여주고 봉투 연출만 생략한다. SR·R·N은 정지 이미지다. 원본 영상 링크는 기존 유튜브 영상으로 유지한다.
- 확률과 SSR 보장: `rates.js`가 기본값(N 55%·R 30%·SR 12%·SSR 3%, SSR 60회 연속 미획득 시 다음 뽑기 확정)이고, 송워리어는 `games/song/rates.js`의 S 10%·A 15%·B 25%·C 25%·D 25%, S 19회 연속 미획득 시 다음 뽑기 확정을 쓴다. 등급 이름과 순서도 이 파일에서 정한다. 게임별 빌드가 해당 설정 파일을 서버와 화면에 함께 배포한다.
- 소리: `sound.js`의 `SOUND_SOURCES`에서 관리한다. `open`은 뽑기 연출 시작, `charge`는 SSR 준비, `reveal`은 일반 카드 공개, `ssr`은 SSR 공개에 맞춰 재생한다. 효과음 3종은 Sound로 만든 오리지널이며, SSR은 준비음과 공통 공개음을 조합한다. 소리 끄기 설정은 브라우저에 저장한다. 닫기·건너뛰기 시 이전 소리를 멈추고, 파일을 못 읽어도 뽑기는 계속된다. 생성 원본과 이어 만들기 파일은 배포하지 않는 `.audio-work/`에 보관한다.
- 메인의 ‘최근 추가된 이슈’는 `history`의 첫 날짜가 가장 최근인 6장을 자동으로 보여준다.
- 등급 요청(songWarrior만, `game.js`의 `votes: true`): 카드 창에서 붐업·붐다운으로 요청한다. 한 사람이 한 카드에 하나이고 표는 쌓인다. 매시 정각에 집계해 차이가 `core.js`의 `VOTE_GAP` 이상이면 한 단계 바뀌고 그 카드의 표만 0이 된다. 바뀐 기록은 D1의 `ranks`에 남고 `history`에 이어 붙여 보여준다. `memes.json`은 바뀌지 않는다.
- 노래 재생(songWarrior): 카드의 노래 듣기와 10연 결과는 팝업 밖의 상단 플레이어 하나를 공유한다. 노래 듣기나 앨범 그림을 눌러도 카드 창과 10곡 목록은 닫히지 않고, 창을 닫아도 재생은 이어진다. ■는 노래만 멈추고, 플레이어는 오른쪽 위 ✕로 닫는다. 다른 곡과 스위치 두 개(‘하이라이트부터’ 기본 켜짐, ‘이어 듣기’ 기본 켜짐)를 제공한다. 하이라이트부터를 끄면 처음부터 튼다. 바꿔도 듣던 곡의 위치는 그대로이고 다음 곡부터 따른다. 자막은 꺼진 채로 시작한다. 붐업·붐다운·좋아요를 여기서도 누를 수 있고, 펼쳐보기에 발매 연도·설명·최초 보유자와 보유 비율이 나온다. 시작 위치는 `start`(초)이고 없으면 길이의 3분의 1이다. 재생 모드와 자동 재생 설정은 브라우저에 기억한다. 유튜브 화면은 가리거나 200px보다 작게 만들지 않는다.
- 방문자 수(songWarrior): 관리자 홈은 뽑으러 온 사람을 브라우저마다 하루 한 번 `visits`에 더한다. 유저 홈은 다른 사람의 방문만 홈마다 하루 한 번 `home_visits`에 더한다. Today는 한국 시간 자정에 바뀐다. 브라우저 저장값을 지우면 다시 셀 수 있다.
- 새로 시작하기: 닉네임과 카드를 지운다. songWarrior는 뽑기권도 처음처럼 30장으로 채우고(`game.js`의 `freshTickets`), 다른 게임은 남은 뽑기권을 그대로 잇는다.
- 노래 요청(songWarrior만, `game.js`의 `wishes: true`): 요청하기 화면에서 하루 5곡까지 받고(`core.js`의 `WISHES`) `/admin`에서 상태만 바꾼다. 카드 추가는 따로 한다.
- 미니홈피(songWarrior): 접속하면 내 홈이 열리고 처음에는 비어 있다. 꾸미기는 셋으로 나뉘어 따로 저장한다. 방(`decor.js`: 가구를 하나씩 놓고 끌어서 옮긴다. 바닥은 u·v, 벽은 s·h 자리로 저장), 캐릭터(`minimi.js`: 부위마다 고른다), 프로필(그림과 글). 화면은 `home-editor.js`, 저장 값 검사는 두 파일의 `check`를 서버도 함께 쓴다. 새 노래 목록은 없다. ‘노래 뽑으러 가기’ 버튼 하나로 관리자 홈(`/?shop`)을 새 창에 열고(새 창이 막히면 같은 창에서 옮겨 간다), 한 곡·10곡 뽑기는 관리자 홈에서만 한다. 카드는 내 계정에 저장한다. 관리자 홈은 `MOODS` 문구와 그림이 들어갈 때마다 바뀌고 새 노래 목록과 가득 꾸민 관리자 전용 방(`SHOP_ROOM`)이 보인다. 공개 홈 주소의 ID는 인증 UUID와 다르다. 구현은 `home.js`, `home-editor.js`, `functions/api/home.js`, `games/song/decor.js`, `games/song/minimi.js`.
- 솔방울(songWarrior): 노래를 뽑으면 모이는 코인. 받는 수와 뽑기 값, 처음부터 쓸 수 있는 물건은 `goods.js`에 있다. `/api/home`의 `spin`이 아직 없는 물건 하나를 주고, 뽑지 않은 물건으로 꾸민 방과 캐릭터는 저장되지 않는다. 표는 migration 0009.
- 프로필 사진(songWarrior): 한 사람에 한 장. 브라우저가 400x448 JPEG로 줄여 `/api/photo`로 보내고 D1에 저장한다(migration 0010). 캔버스에 새로 그려 보내므로 위치 정보가 남지 않고, 서버도 EXIF가 든 사진은 받지 않는다. /admin에는 신고된 사진만 보이고 거기서 지울 수 있다.
- 미니미의 머리는 `hair.js`(정수리·옆머리·앞머리를 조합하고 명암을 넣는다. `grow`가 있는 머리는 꾸미기 화면에서 길이를 바꾼다), 몸과 옷은 `minimi.js`, 춤은 `moves.js`, 마스코트 방울이는 `mascot.js`에 박자별 자세로 적는다. 화면에서는 `pixel.js`가 도트로 찍는다.
- 춤 보기(songWarrior): `http://localhost:5200/dance.html`. 이 컴퓨터에서만 열리고 배포에는 들어가지 않는다(`games/song/dance.html`).
- 관리자 홈의 방울이 테마(songWarrior): 색과 솔방울 비늘 무늬는 `games/song/shop.css`에 모여 있고, 배치는 `homes.css`를 그대로 쓴다. 음악앨범은 모두가 함께 채우므로 누구든 한 번 뽑은 노래를 센다(`app.js`의 `shared`·`inAlbum`).
- 카드 번호: `no`는 한 번 붙으면 티어가 바뀌어도 그대로다. 새 카드는 `tools/cards.mjs add`가 다음 번호를 붙인다.
- 티어 기록: 카드마다 `history`에 등급이 바뀐 날짜가 쌓이고 카드 창에 보인다. 카드 추가와 등급 변경은 `node tools/cards.mjs`로만 한다. 순서와 기준은 [UPDATE.md](UPDATE.md).
- 자동 업데이트: GitHub Actions(`.github/workflows/update.yml`)가 코덱스로 카드를 찾고, `tools/guard.mjs` 검사와 테스트를 통과하면 커밋·배포한다. 결과는 GitHub의 Actions 탭에서 본다. 지침은 `.github/update-meme.md`. gifWarrior와 songWarrior는 `update-gif.md`, `update-song.md`. 예약 실행은 세 게임 모두 보류 중이다. 다시 켜는 법은 `update.yml` 맨 위에 있다. 손으로 돌리려면 Actions에서 게임을 골라 실행한다.
- 코덱스 로그인이 풀려 실패하면: `CODEX_HOME`을 `~/.codex-memewarrior`로 두고 `codex -c cli_auth_credentials_store=file login`을 다시 한 뒤 `gh secret set CODEX_AUTH_JSON < ~/.codex-memewarrior/auth.json`. 이 로그인은 서버 전용이라 다른 곳에서 쓰지 않는다. 저장소를 공개로 바꾸지 않는다.
- 카드가 자동으로 추가되므로 작업 전에는 항상 `git pull`을 한다.
- 관리자: `node tools/admin.mjs status`로 유저와 뽑기 수를 보고, `reset records --yes`(기록만) 또는 `reset all --yes`(닉네임까지)로 서버를 초기화한다. 지우기 전에 `backups/`에 백업한다.
- 현재 접속자: 화면이 8초마다 서버에 물을 때 `players.seen`을 남기고, 90초 안에 소식이 있으면 접속 중으로 본다. 지금은 숨겨 두었고 `app.js`의 `SHOW_ONLINE`을 `true`로 바꾸면 메인에 다시 보인다(그때 하단 안내에 접속자 목록 공개도 적는다).
- 닉네임 규칙과 금지어: `nickname.js`
- 닉네임: 로그인 없이 브라우저에 저장한 비밀 값으로 구분하므로 다른 기기로 옮길 수 없다. 최초 보유자와 SSR 알림, 미니홈피에 전시되는 보유 앨범은 공개된다. 공개 링크에는 인증 비밀 값을 넣지 않는다.
- SSR을 뽑으면 약 2초간 금빛 봉투·빛줄기·별빛 연출 후 움짤 카드와 ‘SSR 획득!’을 표시한다. ‘바로 확인’으로 건너뛸 수 있고, 동작 줄이기 설정에서는 결과를 즉시 표시한다. 카드는 연출 전에 저장되며 콜렉션에서 다시 볼 때는 연출을 반복하지 않는다.

사진·영상 교체 확인일: 2026-12-29. 산타 카리나는 관련 직캠의 공개 조회수를 비교해 걸그룹갤러리의 [11월 28일 KISS N TELL 직캠](https://www.youtube.com/watch?v=0qGNqMTzayc)으로 교체했다. 유튜브 페이지의 공개 메타데이터 기준 16,159,348회로, 기존 buchaCAM 영상 44,599회와 비교 후보 DaftTaengk 3,043,905회, 무슨 말이 필요해 2,990,311회, connect 2,398,267회, Coating 803,896회보다 높았다. 조회수는 확인 시점의 값이며 자동 갱신하지 않는다. 리센느는 ‘갸루의 자세에 대해서 배워보았습니다’ 원본, 베스티·투어스·하츠투하츠·에이티즈는 화제곡 무대, 다른 인물은 해당 방송 장면으로 연결했다.


## 다른 컴퓨터에서 이어서 하기

필요한 것: Git, Node.js, GitHub 로그인(`gh auth login` 후 `gh auth setup-git`). 설치할 패키지는 없다.

1. 처음 한 번: `gh repo clone firenin/memeWarrior`
2. 작업 시작 전: `git pull`
3. 작업 후: `git add -A`, `git commit -m "바꾼 내용"`, `git push`

배포하려면 그 컴퓨터에서 `npx wrangler login`을 한 번 해야 한다. 푸시만으로는 사이트가 바뀌지 않는다.
닉네임은 브라우저마다 따로라 컴퓨터끼리 옮겨지지 않는다.

### 휴대폰에서 솔솔노래 배포

GitHub의 **Actions → 솔솔노래 배포 → Run workflow → main → Run workflow**로 실행한다. 기존 Secret `CLOUDFLARE_API_TOKEN`과 Variable `CLOUDFLARE_ACCOUNT_ID`를 사용하므로 실행하는 휴대폰이나 PC에 Cloudflare 로그인을 추가하지 않아도 된다.

테스트 → 솔솔노래 빌드 → 운영 DB 마이그레이션 조회 → `songwarrior90` 배포 → 실제 사이트의 화면·코드·데이터 비교 순서다. 토큰에는 Pages 배포 권한과 D1 조회 권한이 필요하다. DB 변경이 남아 있으면 배포 전에 멈춘다. DB를 비공개로 백업하고 `out/song`에서 `npx wrangler d1 migrations apply songwarrior-stats --remote`로 적용한 뒤 다시 실행한다. 이 작업은 DB를 수정하거나 카드 조사를 실행하지 않는다.

직접 실행하거나 `main`에 올리는 커밋 메시지에 `[deploy song]`을 넣으면 배포한다. 일반 푸시는 배포하지 않고, 기존 카드 업데이트와 동시에 실행되지 않는다. 성공한 실행의 Summary에서 배포 커밋과 사이트 주소를 확인할 수 있다. 운영 사이트에는 `deployment.json`으로 커밋과 실행 번호도 남긴다.

## 뽑기권과 관리자 페이지

- 가입하면 30장, 한국 시간 0·6·12·18시마다 10장씩 최대 20장까지 찬다. 10연 뽑기는 10장을 한 번에 쓴다. 중복 카드는 조각 1개, 10개면 뽑기권 1장. SSR 없이 60번 뽑으면 다음은 SSR. 숫자는 `core.js`의 `TICKETS`에 있다.
- 다 쓴 사람은 관리자에게 요청할 수 있다(대기 1개, 하루 3번).
- `/admin`에서 요청을 승인·거절하고 뽑기권을 선물한다. 화면은 뽑기권·노래 요청·하이라이트·사진·유저 탭으로 나뉘고, 그 게임에 없는 기능의 탭은 숨는다. 비밀번호는 Cloudflare Pages의 비밀 값 `ADMIN_KEY`이며 `npx wrangler pages secret put ADMIN_KEY`로 바꾼 뒤 다시 배포한다. 로컬에서는 `local-admin`.

## 다른 게임

`games/gif`(gifWarrior)와 `games/song`(songWarrior)은 같은 코드에 문구와 카드만 바꾼 게임이다. `node games/build.mjs gif` 뒤 `out/gif/`에서 배포한다. DB와 유저는 게임마다 따로다.

## 디자인을 고칠 때

- 세 게임 공통: `style.css`(배치, 카드, 창), `index.html`(구조).
- 게임마다 다른 모양: memeWarrior는 `stage.css`와 `index.html` 안의 봉투 그림, 나머지는 `games/<이름>/stage.css`(화면과 뽑기 연출), `object.svg`(메인 그림), `page.json`(문구, 기본 배경색), `game.js`의 `stage`(연출 문구, 덧붙는 그림, 시간).
- 뽑기 연출은 `app.js`의 `showStage`가 `.stage`(등급이 클래스로 붙음)를 띄우고 `--time`이 지나면 카드를 보여 준다. 등급별 빛 색은 `--light`.
- `id`와 버튼 동작은 `app.js`가 쓰므로 바꾸지 않는다. `functions/`, `migrations/`, 카드 목록은 디자인 작업에서 건드리지 않는다.
- 확인: memeWarrior는 `node serve.mjs`(http://localhost:5173), 나머지는 `node games/build.mjs song` 뒤 `out/song`에서 `node serve.mjs`. 휴대폰 너비 390과 PC 1280을 모두 보고 `npm test`를 돌린다.
- 솔솔노래는 모바일과 PC에서 같은 메뉴·안내·프로필·노래 목록을 보여 준다. 모바일에서는 프로필 다음에 본문을 쌓고, 상단 도구와 솔방울·뽑기 버튼은 겹치지 않게 줄을 바꾼다. 노래 모으는 방법과 새로 담은 노래는 같은 기본 펼침 상태를 쓴다. 내 홈 아래의 관리자 홈 안내 칸은 없애고 방 위의 노래 뽑으러 가기 버튼으로 이동한다.
- 캐릭터 꾸미기는 솔방울이 부족해도 미보유 아이템을 미리 입어 볼 수 있다. 미리 입은 아이템이 남아 있으면 저장은 막고 구매 안내를 보여 준다. 구매하거나 보유 아이템으로 바꾸면 저장할 수 있고, 취소하면 실제 캐릭터는 바뀌지 않는다.


## 개인 미니홈피·플레이어·좋아요 배포

- 좋아요는 `likes`에 1인 1곡 1개로 보관하며 다시 누르면 취소한다. 붐업·붐다운의 정각 집계와 독립적이며 좋아요 때문에 등급이 바뀌지 않는다. 앨범 정렬에서 좋아요순을 선택한다.
- 송워리어 상태 조회는 30초 간격이다. 뽑기·투표·좋아요 응답으로 본인 화면은 바로 갱신하고 홈 설정은 입장·저장 시에만 읽는다.
- 10연 재생 목록은 이번 결과의 중복을 제거한 곡들이다. 카드에서 노래 듣기를 누르면 그 곡부터 시작하고, 다른 곡/자동 재생은 공개된 카드 목록을 사용한다. 자동 재생이 차단된 휴대폰에서는 영상의 재생 버튼을 누른다.
- 새 파일을 반영하기 전에 **운영 DB에 `0008_homes_likes.sql`까지 마이그레이션**해야 한다. 아래는 송워리어 배포 순서다.

```sh
npm test
node games/build.mjs song
cd out/song
npx wrangler d1 migrations apply songwarrior-stats --remote
npx wrangler pages deploy --branch main
```

공통 API에도 좋아요 조회가 추가되어 meme/gif를 새로 배포하는 경우 해당 게임 DB에도 마이그레이션을 먼저 적용한다. 기존 플레이어와 카드는 유지되고 홈은 최초 접속 때 생성된다. 로컬 서버는 메모리 DB이므로 서버 재시작 시 기록이 사라진다.

## 친구, 메일 가입 (솔솔노래)

- 친구: 신청(`friends.ok = 0`)하고 상대가 받아들이면(`ok = 1`) 서로의 방에 캐릭터를 두고 올 수 있다. 방 주인은 자리, 자기가 가진 춤, 숨기기만 정하고 옷과 표정은 그 사람의 지금 모습을 따른다(`guests`).
- 가입: `games/song/game.js`의 `accounts`로 켜고 끈다(지금은 켜짐). 게임 이름이 바뀌면 `functions/api/account.js`의 메일 문구와 `privacy.html`도 고친다. 메일로 6자리 번호를 보내고 비밀번호는 없다. 메일 주소는 `MAIL_SECRET`으로 바꾼 값만 저장하므로 **이 값을 잃거나 바꾸면 가입한 사람이 모두 다시 들어올 수 없다.**
- 배포 전에 할 일: `out/song`에서 비밀 값 셋을 넣는다. 없으면 가입 창에 "메일을 보내지 못했어요"가 나온다. `npx wrangler pages secret put MAIL_USER`(보내는 Gmail 주소), `MAIL_PASS`(Gmail 앱 비밀번호), `MAIL_SECRET`(길고 무작위인 글자).
- 로컬에서는 메일을 보내지 않고 `/dev/mail`에 보여 준다.
- 앱 비밀번호가 맞는지는 `node tools/mail.mjs <비밀번호 파일>`로 본다. 처리방침은 `games/song/privacy.html`이고, 올리기 전에 시행일을 적는다. 거기 적은 대로 Gmail 보낸편지함의 인증 메일은 30일 안에 지운다.
- 노래 영상은 **한 곡만 나오는 공식 무대**를 먼저 고른다. 두 곡 이상 이어 부른 영상은 그런 무대가 없을 때만 쓴다.
- 관리자 홈에는 미니룸이 없고, 뽑기권은 방울이 옆에, 0장일 때의 관리자에게 요청하기는 뽑기 버튼 아래에 둔다. 꾸미기 아이템 뽑기는 `games/song/game.js`의 `spins`를 `true`로 바꾸면 다시 보인다. 숨긴 동안에도 솔방울은 쌓인다.
- 로컬 서버(`serve.mjs`)에서는 뽑기권이 떨어지지 않는다. 뽑기권이 0장인 화면을 보려면 `REAL_TICKETS=1`로 켠다.
- 관리자 페이지의 유저 탭에서 한 사람에게 꾸미기 아이템(옷, 춤, 가구 등)을 모두 열어 줄 수 있다. 이렇게 준 물건은 `goods.token`이 `admin`이다.
- 솔솔노래의 내 홈에는 음악앨범과 노래 요청 탭이 없고 관리자 홈에만 있다. 친구 홈에서는 친구의 음악앨범을 볼 수 있다.
- 새로 시작하기는 내 홈(이름 옆)과 관리자 홈(뽑기 버튼 아래)에 모두 보인다. 화면을 정리할 때 빼지 않는다.
- 친구 기능(신청, 홈 방문, 방에 캐릭터 두고 오기)은 숨겨 두었다. `games/song/game.js`의 `friends`를 `true`로 바꾸면 다시 보인다. 홈 주소로 들어온 사람은 그대로 볼 수 있다.
- 솔방울 상점: 꾸미기 화면에서 아직 없는 물건을 누르면 솔방울로 골라 산다(`/api/home`의 `buy`). 값은 `goods.js`의 `PRICE`에 종류별로 있다. 무작위로 뽑는 `spin`은 숨겨 둔 상태다.
- 관리자 페이지의 선물하기에서 뽑기권 대신 솔방울도 보낼 수 있다(migration 0014). 받은 사람에게 한 번 알림이 뜬다.
- 미니홈피 방의 캐릭터는 노래와 상관없이 늘 고른 춤을 춘다(기기에서 동작 줄이기를 켰으면 가만히 있는다).
- 관리자 홈의 랜덤 듣기는 누구든 한 번이라도 뽑은 노래를 섞어 위쪽 플레이어로 튼다. 뽑기권을 쓰지 않고, 듣는 것에는 보상을 주지 않는다.
