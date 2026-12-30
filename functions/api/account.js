// 메일 인증으로 가입하고, 다른 기기에서 같은 메일로 이어서 한다. 비밀번호는 없다
import { GAME } from '../../game.js';
import { dayOf } from '../../core.js';
import { sendMail } from '../../mail.js';

const json = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
const seconds = () => Math.floor(Date.now() / 1000);
// 남의 메일로 마구 보내거나 번호를 찍어 맞히지 못하게 하는 한도. ALL은 Gmail이 하루에 보내 주는 양보다 작게 둔다
export const LIMIT = { life: 600, wait: 60, tries: 5, mail: 6, source: 40, all: 400 };

async function sign(secret, text) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return [...new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(text)))].map((b) => b.toString(16).padStart(2, '0')).join('');
}
// 줄바꿈이나 꺾쇠가 든 주소는 메일 명령에 끼어들 수 있어 받지 않는다
const mailOf = (value) => { const mail = typeof value === 'string' ? value.trim().toLowerCase() : ''; return mail.length <= 254 && /^[a-z\d._%+-]{1,64}@(?:[a-z\d](?:[a-z\d-]*[a-z\d])?\.)+[a-z]{2,}$/.test(mail) ? mail : null; };

async function send(env, request, mail) {
  const db = env.DB, now = seconds(), day = dayOf(now), key = await sign(env.MAIL_SECRET, `mail:${mail}`);
  const source = await sign(env.MAIL_SECRET, `from:${day}:${request.headers.get('CF-Connecting-IP') ?? ''}`);
  const code = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1e6).padStart(6, '0');
  await db.prepare('DELETE FROM mail_codes WHERE day < ?').bind(day).run();
  // 한도 안일 때만 적힌다. 동시에 눌러도 한 번만 나간다
  const { meta } = await db.prepare(`INSERT INTO mail_codes (mail, code, until, sent, day, count, source) SELECT ?1, ?2, ?3, ?4, ?5, 1, ?6
    WHERE (SELECT TOTAL(count) FROM mail_codes WHERE day = ?5) < ${LIMIT.all} AND (SELECT TOTAL(count) FROM mail_codes WHERE day = ?5 AND source = ?6) < ${LIMIT.source}
    ON CONFLICT (mail) DO UPDATE SET code = ?2, until = ?3, tries = 0, sent = ?4, count = count + 1, source = ?6 WHERE sent <= ?4 - ${LIMIT.wait} AND count < ${LIMIT.mail}`)
    .bind(key, await sign(env.MAIL_SECRET, `code:${key}:${code}`), now + LIMIT.life, now, day, source).run();
  if (!meta.changes) {
    const row = await db.prepare('SELECT sent, count FROM mail_codes WHERE mail = ?').bind(key).first();
    return row && row.count < LIMIT.mail && row.sent > now - LIMIT.wait ? json({ error: 'wait', left: row.sent + LIMIT.wait - now }, 429) : json({ error: 'too many' }, 429);
  }
  const message = { to: mail, name: '솔솔노래', subject: `솔솔노래 인증 번호 ${code}`, text: `솔솔노래 인증 번호는 ${code} 이에요.\n${LIMIT.life / 60}분 안에 화면에 넣어 주세요.\n\n직접 요청하지 않았다면 이 메일은 무시하셔도 돼요.\n` };
  try { await (env.sendMail ?? sendMail)({ user: env.MAIL_USER, pass: env.MAIL_PASS, ...message }); }
  catch (error) {
    console.error('메일을 보내지 못했다:', error.message);
    await db.prepare('UPDATE mail_codes SET until = 0, sent = 0 WHERE mail = ?').bind(key).run(); // 바로 다시 받을 수 있게 한다
    return json({ error: 'send' }, 502);
  }
  return json({ sent: true });
}

async function check(env, id, mail, code, swap) {
  const db = env.DB, now = seconds(), key = await sign(env.MAIL_SECRET, `mail:${mail}`);
  const { meta } = await db.prepare(`UPDATE mail_codes SET tries = tries + 1 WHERE mail = ? AND until > ? AND tries < ${LIMIT.tries}`).bind(key, now).run();
  if (!meta.changes) return json({ error: 'expired' }, 410);
  const row = await db.prepare('SELECT code FROM mail_codes WHERE mail = ?').bind(key).first();
  if (row?.code !== await sign(env.MAIL_SECRET, `code:${key}:${code}`)) return json({ error: 'code' }, 403);
  // 여기부터는 이 메일의 주인이다
  const done = () => db.prepare('UPDATE mail_codes SET until = 0 WHERE mail = ?').bind(key).run();
  const me = id && await db.prepare('SELECT p.nick, a.mail FROM players p LEFT JOIN accounts a ON a.player = p.id WHERE p.id = ?').bind(id).first();
  const joined = () => db.prepare('SELECT p.id, p.nick FROM accounts a JOIN players p ON p.id = a.player WHERE a.mail = ?').bind(key).first();
  let account = await joined();
  if (account && me && account.id !== id && !swap) return json({ other: account.nick, nick: me.nick }); // 지금 기록을 버리고 옮겨 갈지 먼저 묻는다. 번호는 아직 쓸 수 있다
  if (account) { await done(); return json({ id: account.id, nick: account.nick }); }
  if (!me) return json({ error: 'no account' }, 404);
  if (me.mail) return json({ error: 'joined' }, 409); // 이미 다른 메일로 가입했다
  await db.prepare('INSERT OR IGNORE INTO accounts (mail, player, at) VALUES (?, ?, ?)').bind(key, id, now).run();
  account = await joined();
  if (account?.id !== id) return json({ error: 'joined' }, 409);
  await done();
  return json({ id, nick: me.nick, joined: true });
}

export async function onRequestPost({ request, env }) {
  if (!GAME.accounts) return json({ error: 'not found' }, 404);
  if (request.headers.get('Origin') !== new URL(request.url).origin) return json({ error: 'forbidden' }, 403);
  const id = request.headers.get('X-Player'), raw = await request.text();
  let body = null;
  try { if (raw.length < 1000) body = JSON.parse(raw); } catch { /* 형식 오류로 처리된다 */ }
  // 가입을 풀면 메일 기록만 지운다. 닉네임과 카드는 이 브라우저에 남는다
  if (body?.leave === true) { const { meta } = await env.DB.prepare('DELETE FROM accounts WHERE player = ?').bind(id ?? '').run(); return meta.changes ? json({ left: true }) : json({ error: 'no account' }, 404); }
  const mail = mailOf(body?.mail);
  if (!mail) return json({ error: 'format' }, 400);
  if (!env.MAIL_SECRET || !(env.sendMail || (env.MAIL_USER && env.MAIL_PASS))) return json({ error: 'send' }, 503);
  if (body.code === undefined) return send(env, request, mail);
  if (typeof body.code !== 'string' || !/^\d{6}$/.test(body.code)) return json({ error: 'code' }, 403);
  return check(env, id, mail, body.code, body.swap === true);
}
export const onRequestGet = () => json({ error: 'not found' }, 404);
