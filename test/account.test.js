import test from 'node:test';
import assert from 'node:assert/strict';
import { openDb } from '../dev-db.js';
import * as account from '../functions/api/account.js';
import * as game from '../functions/api/game.js';
import { GAME } from '../game.js';
import { sendMail } from '../mail.js';

GAME.accounts = true;
const setup = () => { const env = { DB: openDb(), MAIL_SECRET: 's', box: [] }; env.sendMail = async (m) => { env.box.push(m); }; return env; };
const post = async (env, id, body, api = account, ip = '1.1.1.1', origin = 'http://game.test') => {
  const response = await api.onRequestPost({ env, request: new Request('http://game.test/api', { method: 'POST', headers: { Origin: origin, 'CF-Connecting-IP': ip, ...(id && { 'X-Player': id }) }, body: JSON.stringify(body) }) });
  return { status: response.status, ...await response.json() };
};
const join = async (env, nick) => (await post(env, null, { nick }, game)).id;
const codeOf = (env) => env.box.at(-1).subject.match(/\d{6}/)[0];
const again = (env) => env.DB.prepare('UPDATE mail_codes SET sent = 0').run();
const state = async (env, id) => (await game.onRequestGet({ env, request: new Request('http://game.test/api', { headers: { 'X-Player': id } }) })).json();

test('메일 번호로 가입하고 다른 기기에서 같은 기록을 이어 간다. 주소는 저장하지 않는다', async () => {
  const env = setup(), id = await join(env, 'owner'), mail = 'Some.One@Example.com';
  assert.ok(!(await state(env, id)).member);
  assert.equal((await post(env, id, { mail })).sent, true);
  assert.equal(env.box[0].to, 'some.one@example.com');
  const code = codeOf(env);
  assert.equal((await post(env, id, { mail, code: code === '000000' ? '000001' : '000000' })).status, 403);
  assert.deepEqual(await post(env, id, { mail, code }), { status: 200, id, nick: 'owner', joined: true });
  assert.equal((await post(env, id, { mail, code })).status, 410); // 쓴 번호는 다시 쓰지 못한다
  assert.ok((await state(env, id)).member);
  await again(env); await post(env, null, { mail });
  assert.equal((await post(env, null, { mail, code: codeOf(env) })).id, id);
  // 다른 기록이 있는 기기에서는 먼저 묻고, 그러겠다고 하면 옮겨 간다
  const guest = await join(env, 'guest'); await again(env); await post(env, guest, { mail });
  assert.deepEqual(await post(env, guest, { mail, code: codeOf(env) }), { status: 200, other: 'owner', nick: 'guest' });
  assert.equal((await post(env, guest, { mail, code: codeOf(env), swap: true })).id, id);
  const saved = JSON.stringify([env.DB.prepare('SELECT * FROM accounts').all(), env.DB.prepare('SELECT * FROM mail_codes').all()]);
  assert.doesNotMatch(saved, /example|some\.one|1\.1\.1\.1/i); assert.ok(!saved.includes(codeOf(env)));
  assert.equal((await post(env, id, { leave: true })).left, true);
  assert.ok(!(await state(env, id)).member && (await state(env, id)).nick === 'owner');
});

test('번호를 찍어 맞히거나 남의 메일로 마구 보낼 수 없다', async () => {
  const env = setup(), id = await join(env, 'owner'), mail = 'a@b.co';
  for (const bad of ['', 'a@b', 'a b@c.co', 'a@b.co\r\nRCPT TO:<x@y.co>', '<a@b.co>', 'a@b.co,c@d.co', 3]) assert.equal((await post(env, id, { mail: bad })).status, 400);
  await post(env, id, { mail });
  assert.equal((await post(env, id, { mail })).error, 'wait');
  const code = codeOf(env), wrong = code === '111111' ? '222222' : '111111';
  for (let i = 0; i < account.LIMIT.tries; i++) assert.equal((await post(env, id, { mail, code: wrong })).status, 403);
  assert.equal((await post(env, id, { mail, code })).status, 410); // 다섯 번 틀리면 맞는 번호도 안 된다
  await again(env); await post(env, id, { mail }); await env.DB.prepare('UPDATE mail_codes SET until = 1').run();
  assert.equal((await post(env, id, { mail, code: codeOf(env) })).status, 410); // 시간이 지난 번호
  for (let i = 2; i < account.LIMIT.mail; i++) { await again(env); assert.equal((await post(env, id, { mail })).status, 200); }
  await again(env); assert.equal((await post(env, id, { mail })).error, 'too many');
  for (let i = account.LIMIT.mail; i < account.LIMIT.source; i++) assert.equal((await post(env, id, { mail: `a${i}@b.co` })).status, 200);
  assert.equal((await post(env, id, { mail: 'z@b.co' })).error, 'too many');
  assert.equal((await post(env, id, { mail: 'z@b.co' }, account, '2.2.2.2')).status, 200);
  assert.equal((await post(env, null, { mail: 'z@b.co', code: codeOf(env) })).error, 'no account');
  assert.equal((await post(env, id, { mail }, account, '3.3.3.3', 'http://evil.test')).status, 403);
  const quiet = console.error; console.error = () => {}; env.sendMail = async () => { throw new Error('x'); };
  assert.equal((await post(env, id, { mail: 'y@b.co' }, account, '4.4.4.4')).status, 502); console.error = quiet;
  assert.equal((await post({ DB: env.DB }, id, { mail })).status, 503);
});

test('Gmail과 주고받는 말의 순서가 맞고, 거절당하면 실패로 알린다', async () => {
  const talk = async (auth) => {
    const said = []; let out, closed = 0, data = false; const say = (t) => out.enqueue(new TextEncoder().encode(t));
    const socket = { readable: new ReadableStream({ start(c) { out = c; say('220 hi\r\n'); } }), close() { closed++; }, writable: new WritableStream({ write(bytes) {
      const text = new TextDecoder().decode(bytes); said.push(text);
      if (data) { data = false; say('250 ok\r\n'); } else if (text.startsWith('EHLO')) { say('250-smtp\r\n250-AU'); say('TH PLAIN\r\n250 ok\r\n'); } else if (text.startsWith('AUTH')) say(auth); else if (text === 'DATA\r\n') { data = true; say('354 go\r\n'); } else say('250 ok\r\n');
    } }) };
    let failed = null; await sendMail({ user: 'g@gmail.com', pass: 'pw', name: '솔솔노래', to: 'a@b.co', subject: '번호 123456', text: '안녕' }, () => socket).catch((e) => { failed = e.message; });
    return { said, closed, failed };
  };
  const good = await talk('235 ok\r\n');
  assert.equal(good.failed, null); assert.equal(good.closed, 1);
  assert.deepEqual(good.said.map((s) => s.slice(0, 9)), ['EHLO sols', 'AUTH PLAI', 'MAIL FROM', 'RCPT TO:<', 'DATA\r\n', 'From: =?U', 'QUIT\r\n']);
  assert.equal(Buffer.from(good.said[1].split(' ')[2], 'base64').toString(), '\0g@gmail.com\0pw');
  assert.ok(good.said[5].endsWith(`\r\n\r\n${Buffer.from('안녕').toString('base64')}\r\n.\r\n`));
  const bad = await talk('535 no\r\n');
  assert.match(bad.failed, /535/); assert.equal(bad.closed, 1);
});
