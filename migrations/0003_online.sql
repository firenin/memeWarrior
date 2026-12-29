-- 현재 접속자. seen은 마지막으로 확인된 때, came은 이번에 들어온 때(초 단위 시각)
ALTER TABLE players ADD COLUMN seen INTEGER NOT NULL DEFAULT 0;
ALTER TABLE players ADD COLUMN came INTEGER NOT NULL DEFAULT 0;
