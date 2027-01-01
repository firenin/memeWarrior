-- 대표곡과 그 노래에 얽힌 추억. 인증 값은 공개 응답에 포함하지 않는다.
CREATE TABLE home_music (
  player TEXT PRIMARY KEY REFERENCES players(id) ON DELETE CASCADE,
  card TEXT NOT NULL,
  memory TEXT NOT NULL DEFAULT '',
  updated INTEGER NOT NULL
);
CREATE TABLE home_notes (
  n INTEGER PRIMARY KEY AUTOINCREMENT,
  home TEXT NOT NULL REFERENCES homes(public_id) ON DELETE CASCADE,
  author TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  card TEXT NOT NULL DEFAULT '',
  message TEXT NOT NULL DEFAULT '',
  reply_to INTEGER REFERENCES home_notes(n) ON DELETE SET NULL,
  at INTEGER NOT NULL
);
CREATE INDEX home_notes_home ON home_notes(home, n DESC);
CREATE INDEX home_notes_author ON home_notes(author);
CREATE INDEX home_music_updated ON home_music(updated DESC, player);
CREATE INDEX home_music_card ON home_music(card);
