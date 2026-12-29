// 관리자 페이지(/admin)가 쓰는 서버. 비밀번호는 Cloudflare에 ADMIN_KEY로 저장하고 코드에는 적지 않는다.
const json = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
const digest = async (text) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));

async function refuse(request, env) {
  if (!env.ADMIN_KEY) return json({ error: 'not ready' }, 503);
  const [a, b] = await Promise.all([digest(request.headers.get('X-Admin') ?? ''), digest(env.ADMIN_KEY)]);
  // 틀린 글자 위치에 따라 걸리는 시간이 달라지지 않게 끝까지 비교한다
  return a.reduce((diff, byte, i) => diff | (byte ^ b[i]), 0) ? json({ error: 'wrong key' }, 401) : null;
}

async function view(db) {
  const [waiting, done, players, wishes] = (await db.batch([
    db.prepare("SELECT r.n, p.nick, r.message, r.at FROM requests r JOIN players p ON p.id = r.player WHERE r.status = 'wait' ORDER BY r.n DESC LIMIT 100"),
    db.prepare("SELECT r.n, p.nick, r.message, r.at, r.status, r.given FROM requests r JOIN players p ON p.id = r.player WHERE r.status <> 'wait' ORDER BY r.n DESC LIMIT 20"),
    db.prepare('SELECT nick, tickets, seen, (SELECT COUNT(*) FROM owned WHERE player = players.id) AS kinds, (SELECT TOTAL(count) FROM owned WHERE player = players.id) AS pulls FROM players ORDER BY seen DESC, rowid DESC LIMIT 300'),
    db.prepare("SELECT w.n, p.nick, w.title, w.artist, w.memo, w.at, w.status FROM wishes w JOIN players p ON p.id = w.player ORDER BY w.status = 'wait' DESC, w.n DESC LIMIT 100"),
  ])).map((r) => r.results);
  return json({ waiting, done, players, wishes });
}

export async function onRequestGet({ request, env }) {
  return (await refuse(request, env)) ?? view(env.DB);
}

export async function onRequestPost({ request, env }) {
  if (request.headers.get('Origin') !== new URL(request.url).origin) return json({ error: 'forbidden' }, 403);
  const refused = await refuse(request, env);
  if (refused) return refused;
  const db = env.DB;
  let body;
  try { body = await request.json(); } catch { body = null; }
  if (Number.isInteger(body?.wish) && ['ok', 'no', 'wait'].includes(body.status)) {
    await db.prepare('UPDATE wishes SET status = ? WHERE n = ?').bind(body.status, body.wish).run();
    return view(db);
  }
  const amount = body?.amount;
  if (!Number.isInteger(amount) || amount < 0 || amount > 100) return json({ error: 'amount' }, 400);
  const add = 'UPDATE players SET tickets = tickets + ?1, gifted = gifted + ?1';

  if (Number.isInteger(body.answer)) { // 요청에 답하기. 0장이면 거절
    // 한 트랜잭션이고 대기 중일 때만 주므로 두 번 눌러도 한 번만 들어간다
    await db.batch([
      db.prepare(`${add} WHERE id = (SELECT player FROM requests WHERE n = ?2 AND status = 'wait')`).bind(amount, body.answer),
      db.prepare("UPDATE requests SET status = ?1, given = ?2 WHERE n = ?3 AND status = 'wait'").bind(amount ? 'ok' : 'no', amount, body.answer),
    ]);
  } else if (amount && body.all === true) {
    await db.prepare(add).bind(amount).run();
  } else if (amount && typeof body.nick === 'string') {
    const { meta } = await db.prepare(`${add} WHERE nick = ?2`).bind(amount, body.nick).run();
    if (!meta.changes) return json({ error: 'no player' }, 404);
  } else return json({ error: 'bad request' }, 400);
  return view(db);
}
