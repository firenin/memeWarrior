-- 하루 방문자 수. 브라우저마다 하루에 한 번만 센다. 누구인지는 적지 않는다
CREATE TABLE visits (
  day INTEGER PRIMARY KEY, -- 한국 날짜 번호(core.js의 dayOf)
  count INTEGER NOT NULL
);
