# memeWarrior

화제의 연예인을 카드로 뽑아 모으는 무료 웹 게임. 게임은 정적 사이트로 돌고, 전체 통계만 Cloudflare Pages Function(`functions/api/stats.js`)과 D1에 저장한다.

- 실행: `npm run dev` 후 http://localhost:5173
- 통계까지 실행: `npm run build` 후 `npx wrangler d1 migrations apply memewarrior-stats --local`, `npx wrangler pages dev`
- 배포: `npm run build` 후 `npx wrangler pages deploy --branch main`
- 테스트: `npm test`
- 카드 목록: `data/memes.json`. 사진은 `video`(유튜브 영상 id)의 썸네일을 유튜브에서 불러온다. `focus`는 얼굴의 가로 위치(%), 세로 영상은 `vertical: true`, `credit`은 업로더 이름이다.
- 확률: `core.js` 맨 위


## 다른 컴퓨터에서 이어서 하기

필요한 것: Git, Node.js, GitHub 로그인(`gh auth login` 후 `gh auth setup-git`). 설치할 패키지는 없다.

1. 처음 한 번: `gh repo clone firenin/memeWarrior`
2. 작업 시작 전: `git pull`
3. 작업 후: `git add -A`, `git commit -m "바꾼 내용"`, `git push`

배포하려면 그 컴퓨터에서 `npx wrangler login`을 한 번 해야 한다. 푸시만으로는 사이트가 바뀌지 않는다.
뽑은 카드 기록은 브라우저에 저장되므로 컴퓨터끼리 옮겨지지 않는다.
