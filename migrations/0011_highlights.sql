-- 노래의 하이라이트 시작 위치(초). marks는 유저마다 고른 곳, highlights는 모두에게 쓰는 값이다
CREATE TABLE marks (
  card TEXT NOT NULL,
  player TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  at INTEGER NOT NULL,
  PRIMARY KEY (card, player)
);
CREATE TABLE highlights (
  card TEXT PRIMARY KEY,
  at INTEGER NOT NULL,
  admin INTEGER NOT NULL -- 1이면 관리자가 정한 값이라 유저가 고른 것으로 바뀌지 않는다
);
