-- 뽑기권. 이미 있던 유저도 가입 선물과 같은 30장으로 시작한다.
ALTER TABLE players ADD COLUMN tickets INTEGER NOT NULL DEFAULT 30;
ALTER TABLE players ADD COLUMN slot INTEGER NOT NULL DEFAULT 0;   -- 마지막으로 충전받은 시간대 번호
ALTER TABLE players ADD COLUMN shards INTEGER NOT NULL DEFAULT 0; -- 중복 카드 조각
ALTER TABLE players ADD COLUMN pity INTEGER NOT NULL DEFAULT 0;   -- SSR 없이 뽑은 횟수
ALTER TABLE players ADD COLUMN gifted INTEGER NOT NULL DEFAULT 0; -- 관리자가 보낸 뽑기권을 모두 더한 수
-- 뽑기권 요청. status: wait(대기), ok(승인), no(거절)
CREATE TABLE requests (
  n INTEGER PRIMARY KEY AUTOINCREMENT,
  player TEXT NOT NULL,
  message TEXT NOT NULL,
  at INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'wait',
  given INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX requests_player ON requests (player);
