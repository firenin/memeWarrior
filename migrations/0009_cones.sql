-- 솔방울(코인)과, 솔방울로 뽑은 미니미·방 물건. 물건 이름표는 goods.js에 있다
ALTER TABLE players ADD COLUMN cones INTEGER NOT NULL DEFAULT 0;
CREATE TABLE goods (
  player TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  item TEXT NOT NULL,
  token TEXT NOT NULL, -- 이 물건을 얻은 뽑기. 물건을 받은 뽑기만 솔방울을 쓴다
  PRIMARY KEY (player, item)
);
