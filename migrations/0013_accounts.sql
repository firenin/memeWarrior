-- 메일로 가입한 사람. 메일 주소는 적지 않고 비밀 값으로 바꾼 것만 둔다. 같은 메일인지는 알 수 있지만 주소로 되돌릴 수 없다
CREATE TABLE accounts (
  mail TEXT PRIMARY KEY,
  player TEXT NOT NULL UNIQUE REFERENCES players(id) ON DELETE CASCADE,
  at INTEGER NOT NULL
);
-- 보낸 인증 번호. 번호도 바꾼 값으로 두고, 하루가 지난 줄은 다음에 보낼 때 지운다
CREATE TABLE mail_codes (
  mail TEXT PRIMARY KEY,
  code TEXT NOT NULL,
  until INTEGER NOT NULL,
  tries INTEGER NOT NULL DEFAULT 0,
  sent INTEGER NOT NULL,
  day INTEGER NOT NULL,
  count INTEGER NOT NULL,
  source TEXT NOT NULL -- 보낸 곳을 바꾼 값. 한 곳에서 남의 메일로 마구 보내는 것을 막는다
);
CREATE INDEX mail_codes_day ON mail_codes(day, source);
