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
- 확률: `core.js` 맨 위
- 소리: `sounds/`에 파일을 넣고 `sound.js`의 `SOUND_SOURCES`에 적는다. 지금은 SSR 카드가 나타날 때(`ssr`)만 쓰고, `open`·`charge`·`reveal`은 비어 있다.
- 메인의 ‘최근 추가된 이슈’는 `history`의 첫 날짜가 가장 최근인 6장을 자동으로 보여준다.
- 카드 번호: `no`는 한 번 붙으면 티어가 바뀌어도 그대로다. 새 카드는 `tools/cards.mjs add`가 다음 번호를 붙인다.
- 티어 기록: 카드마다 `history`에 등급이 바뀐 날짜가 쌓이고 카드 창에 보인다. 카드 추가와 등급 변경은 `node tools/cards.mjs`로만 한다. 순서와 기준은 [UPDATE.md](UPDATE.md).
- 자동 업데이트: GitHub Actions(`.github/workflows/update.yml`)가 매일 0·6·12·18시에 코덱스로 이슈를 찾고, `tools/guard.mjs` 검사와 테스트를 통과하면 커밋·배포한다. 결과는 GitHub의 Actions 탭에서 본다. 지침은 `.github/update-meme.md`. gifWarrior는 매일 14:30, songWarrior는 20:30에 한 번씩 같은 방식으로 카드를 0~3장 더한다(`update-gif.md`, `update-song.md`). 손으로 돌리려면 Actions에서 게임을 골라 실행한다.
- 코덱스 로그인이 풀려 실패하면: `CODEX_HOME`을 `~/.codex-memewarrior`로 두고 `codex -c cli_auth_credentials_store=file login`을 다시 한 뒤 `gh secret set CODEX_AUTH_JSON < ~/.codex-memewarrior/auth.json`. 이 로그인은 서버 전용이라 다른 곳에서 쓰지 않는다. 저장소를 공개로 바꾸지 않는다.
- 카드가 자동으로 추가되므로 작업 전에는 항상 `git pull`을 한다.
- 관리자: `node tools/admin.mjs status`로 유저와 뽑기 수를 보고, `reset records --yes`(기록만) 또는 `reset all --yes`(닉네임까지)로 서버를 초기화한다. 지우기 전에 `backups/`에 백업한다.
- 현재 접속자: 화면이 8초마다 서버에 물을 때 `players.seen`을 남기고, 90초 안에 소식이 있으면 접속 중으로 본다. 지금은 숨겨 두었고 `app.js`의 `SHOW_ONLINE`을 `true`로 바꾸면 메인에 다시 보인다(그때 하단 안내에 접속자 목록 공개도 적는다).
- 닉네임 규칙과 금지어: `nickname.js`
- 닉네임: 로그인 없이 브라우저에 저장한 비밀 값으로 구분하므로 다른 기기로 옮길 수 없다. 최초 보유자와 SSR 알림은 모두에게 보인다.
- SSR을 뽑으면 약 2초간 금빛 봉투·빛줄기·별빛 연출 후 움짤 카드와 ‘SSR 획득!’을 표시한다. ‘바로 확인’으로 건너뛸 수 있고, 동작 줄이기 설정에서는 결과를 즉시 표시한다. 카드는 연출 전에 저장되며 콜렉션에서 다시 볼 때는 연출을 반복하지 않는다.

사진·영상 교체 확인일: 2026-12-29. 산타 카리나는 관련 직캠의 공개 조회수를 비교해 걸그룹갤러리의 [11월 28일 KISS N TELL 직캠](https://www.youtube.com/watch?v=0qGNqMTzayc)으로 교체했다. 유튜브 페이지의 공개 메타데이터 기준 16,159,348회로, 기존 buchaCAM 영상 44,599회와 비교 후보 DaftTaengk 3,043,905회, 무슨 말이 필요해 2,990,311회, connect 2,398,267회, Coating 803,896회보다 높았다. 조회수는 확인 시점의 값이며 자동 갱신하지 않는다. 리센느는 ‘갸루의 자세에 대해서 배워보았습니다’ 원본, 베스티·투어스·하츠투하츠·에이티즈는 화제곡 무대, 다른 인물은 해당 방송 장면으로 연결했다.


## 다른 컴퓨터에서 이어서 하기

필요한 것: Git, Node.js, GitHub 로그인(`gh auth login` 후 `gh auth setup-git`). 설치할 패키지는 없다.

1. 처음 한 번: `gh repo clone firenin/memeWarrior`
2. 작업 시작 전: `git pull`
3. 작업 후: `git add -A`, `git commit -m "바꾼 내용"`, `git push`

배포하려면 그 컴퓨터에서 `npx wrangler login`을 한 번 해야 한다. 푸시만으로는 사이트가 바뀌지 않는다.
닉네임은 브라우저마다 따로라 컴퓨터끼리 옮겨지지 않는다.

## 뽑기권과 관리자 페이지

- 가입하면 30장, 한국 시간 0·6·12·18시마다 10장씩 최대 20장까지 찬다. 10연 뽑기는 10장을 한 번에 쓴다. 중복 카드는 조각 1개, 10개면 뽑기권 1장. SSR 없이 60번 뽑으면 다음은 SSR. 숫자는 `core.js`의 `TICKETS`에 있다.
- 다 쓴 사람은 관리자에게 요청할 수 있다(대기 1개, 하루 3번).
- `/admin`에서 요청을 승인·거절하고 뽑기권을 선물한다. 비밀번호는 Cloudflare Pages의 비밀 값 `ADMIN_KEY`이며 `npx wrangler pages secret put ADMIN_KEY`로 바꾼 뒤 다시 배포한다. 로컬에서는 `local-admin`.

## 다른 게임

`games/gif`(gifWarrior)와 `games/song`(songWarrior)은 같은 코드에 문구와 카드만 바꾼 게임이다. `node games/build.mjs gif` 뒤 `out/gif/`에서 배포한다. DB와 유저는 게임마다 따로다.

## 디자인을 고칠 때

- 세 게임 공통: `style.css`(배치, 카드, 창), `index.html`(구조).
- 게임마다 다른 모양: memeWarrior는 `stage.css`와 `index.html` 안의 봉투 그림, 나머지는 `games/<이름>/stage.css`(화면과 뽑기 연출), `object.svg`(메인 그림), `page.json`(문구, 기본 배경색), `game.js`의 `stage`(연출 문구, 덧붙는 그림, 시간).
- 뽑기 연출은 `app.js`의 `showStage`가 `.stage`(등급이 클래스로 붙음)를 띄우고 `--time`이 지나면 카드를 보여 준다. 등급별 빛 색은 `--light`.
- `id`와 버튼 동작은 `app.js`가 쓰므로 바꾸지 않는다. `functions/`, `migrations/`, 카드 목록은 디자인 작업에서 건드리지 않는다.
- 확인: memeWarrior는 `node serve.mjs`(http://localhost:5173), 나머지는 `node games/build.mjs song` 뒤 `out/song`에서 `node serve.mjs`. 휴대폰 너비 390과 PC 1280을 모두 보고 `npm test`를 돌린다.
