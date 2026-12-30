-- 친구 관계. 한 쌍에 한 줄이고, player가 신청해서 friend가 받아들이면 ok가 1이 된다
CREATE TABLE friends (
  player TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  friend TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  ok INTEGER NOT NULL DEFAULT 0,
  at INTEGER NOT NULL,
  PRIMARY KEY (player, friend)
);
CREATE INDEX friends_friend ON friends(friend);
-- 친구 방(host)에 두고 온 캐릭터. 옷과 표정은 저장하지 않고, 볼 때마다 그 사람의 지금 모습을 보인다
CREATE TABLE guests (
  host TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  player TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  a INTEGER, -- 방 주인이 정한 자리. 비어 있으면 알아서 자리를 잡는다
  b INTEGER,
  dance TEXT NOT NULL DEFAULT '', -- 방 주인이 시킨 춤. 비어 있으면 원래 춤을 춘다
  hidden INTEGER NOT NULL DEFAULT 0,
  at INTEGER NOT NULL,
  PRIMARY KEY (host, player)
);
CREATE INDEX guests_player ON guests(player);
