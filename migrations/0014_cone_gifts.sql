-- 관리자가 보낸 솔방울을 모두 더한 수. 받은 사람에게 한 번만 알리는 데 쓴다
ALTER TABLE players ADD COLUMN cone_gifts INTEGER NOT NULL DEFAULT 0;
