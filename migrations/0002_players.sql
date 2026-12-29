-- 닉네임별 콜렉션. 예전 익명 집계(stats)는 더 쓰지 않는다.
CREATE TABLE players (
  id TEXT PRIMARY KEY, -- 브라우저만 아는 비밀 값. 응답으로 다른 사람에게 보내지 않는다
  nick TEXT NOT NULL UNIQUE COLLATE NOCASE
);
CREATE TABLE owned (
  player TEXT NOT NULL,
  card TEXT NOT NULL,
  count INTEGER NOT NULL,
  PRIMARY KEY (player, card)
);
CREATE TABLE cards (
  id TEXT PRIMARY KEY,
  pulls INTEGER NOT NULL,
  owners INTEGER NOT NULL,
  first_nick TEXT NOT NULL
);
CREATE TABLE feed (
  n INTEGER PRIMARY KEY AUTOINCREMENT,
  nick TEXT NOT NULL,
  card TEXT NOT NULL
);
