-- 붐업(1)·붐다운(-1). 한 사람이 한 카드에 하나. 그 카드의 등급이 바뀔 때까지 쌓인다
CREATE TABLE votes (
  card TEXT NOT NULL,
  player TEXT NOT NULL,
  dir INTEGER NOT NULL,
  hour INTEGER NOT NULL, -- 누른 시각(core.js의 hourOf)
  PRIMARY KEY (card, player)
);
-- 붐업·붐다운으로 등급이 바뀐 기록. 카드 목록 파일의 history에 이어 붙여 지금 등급을 정한다
CREATE TABLE ranks (
  hour INTEGER NOT NULL,
  card TEXT NOT NULL,
  rank TEXT NOT NULL,
  date TEXT NOT NULL, -- 바뀐 날
  time TEXT NOT NULL, -- 바뀐 때('15시')
  up INTEGER NOT NULL,
  down INTEGER NOT NULL,
  PRIMARY KEY (hour, card)
);
