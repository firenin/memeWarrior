-- 노래 추가 요청. status: wait(확인 중), ok(추가함), no(추가하지 않음)
CREATE TABLE wishes (
  n INTEGER PRIMARY KEY AUTOINCREMENT,
  player TEXT NOT NULL,
  title TEXT NOT NULL,
  artist TEXT NOT NULL,
  memo TEXT NOT NULL,
  at INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'wait'
);
CREATE INDEX wishes_player ON wishes (player);
