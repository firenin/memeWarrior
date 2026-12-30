-- 프로필 사진. 한 사람에 한 장이고, 브라우저에서 작게 줄여 보낸다
CREATE TABLE photos (
  player TEXT PRIMARY KEY REFERENCES players(id) ON DELETE CASCADE,
  version TEXT NOT NULL, -- 사진을 바꿀 때마다 새로 정한다. 주소에 붙여 옛 사진이 남지 않게 한다
  data BLOB NOT NULL,
  at INTEGER NOT NULL
);
CREATE TABLE photo_reports (
  version TEXT NOT NULL,
  player TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  PRIMARY KEY (version, player)
);
