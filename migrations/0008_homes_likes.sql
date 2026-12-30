-- 공개 주소는 플레이어의 비밀 인증 값과 분리한다.
CREATE TABLE homes (
  player TEXT PRIMARY KEY REFERENCES players(id) ON DELETE CASCADE,
  public_id TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL DEFAULT '',
  subtitle TEXT NOT NULL DEFAULT '',
  intro TEXT NOT NULL DEFAULT '',
  sign TEXT NOT NULL DEFAULT '',
  cover INTEGER NOT NULL DEFAULT 0,
  note TEXT NOT NULL DEFAULT '',
  mood TEXT NOT NULL DEFAULT '',
  decor TEXT NOT NULL DEFAULT '',
  minimi TEXT NOT NULL DEFAULT '',
  accent TEXT NOT NULL DEFAULT '#54939d'
);
CREATE TABLE home_visits (
  home TEXT NOT NULL,
  day INTEGER NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (home, day)
);
-- 좋아요는 정각에 집계·삭제하는 등급 투표와 독립적으로 남긴다.
CREATE TABLE likes (
  card TEXT NOT NULL,
  player TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  PRIMARY KEY (card, player)
);
