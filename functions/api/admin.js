// 관리자 페이지(/admin)가 쓰는 서버. 비밀번호는 Cloudflare에 ADMIN_KEY로 저장하고 코드에는 적지 않는다.
import { GAME } from '../../game.js';

const json = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
const digest = async (text) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));

export async function refuse(request, env) {
  if (!env.ADMIN_KEY) return json({ error: 'not ready' }, 503);
  const [a, b] = await Promise.all([digest(request.headers.get('X-Admin') ?? ''), digest(env.ADMIN_KEY)]);
  // 틀린 글자 위치에 따라 걸리는 시간이 달라지지 않게 끝까지 비교한다
  return a.reduce((diff, byte, i) => diff | (byte ^ b[i]), 0) ? json({ error: 'wrong key' }, 401) : null;
}

async function view(db) {
  const [waiting, done, players, wishes, photos] = (await db.batch([
    db.prepare("SELECT r.n, p.nick, r.message, r.at FROM requests r JOIN players p ON p.id = r.player WHERE r.status = 'wait' ORDER BY r.n DESC LIMIT 100"),
    db.prepare("SELECT r.n, p.nick, r.message, r.at, r.status, r.given FROM requests r JOIN players p ON p.id = r.player WHERE r.status <> 'wait' ORDER BY r.n DESC LIMIT 20"),
    db.prepare('SELECT nick, tickets, cones, seen, (SELECT COUNT(*) FROM owned WHERE player = players.id) AS kinds, (SELECT TOTAL(count) FROM owned WHERE player = players.id) AS pulls, (SELECT COUNT(*) FROM goods WHERE player = players.id) AS items FROM players ORDER BY seen DESC, rowid DESC LIMIT 300'),
    db.prepare("SELECT w.n, p.nick, w.title, w.artist, w.memo, w.at, w.status FROM wishes w JOIN players p ON p.id = w.player ORDER BY w.status = 'wait' DESC, w.n DESC LIMIT 100"),
    db.prepare('SELECT h.public_id AS home, p.nick, f.version, f.at, (SELECT COUNT(*) FROM photo_reports WHERE version = f.version) AS reports FROM photos f JOIN homes h ON h.player = f.player JOIN players p ON p.id = f.player WHERE f.version IN (SELECT version FROM photo_reports) ORDER BY reports DESC, f.at DESC LIMIT 200'),
  ])).map((r) => r.results);
  return json({ waiting, done, players, wishes, photos });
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
  if (typeof body?.photo === 'string') { // 본 그 사진만 지운다. 그사이 바꾼 사진은 그대로 둔다
    await db.prepare('DELETE FROM photos WHERE version = ?').bind(body.photo).run();
    return view(db);
  }
  if (typeof body?.unlock === 'string') { // 뽑아야 쓸 수 있는 꾸미기 아이템을 한 사람에게 모두 연다. 이미 가진 것은 그대로 둔다
    if (!GAME.moods) return json({ error: 'bad request' }, 400);
    if (!await db.prepare('SELECT 1 FROM players WHERE nick = ?').bind(body.unlock).first()) return json({ error: 'no player' }, 404);
    const items = Object.values(GAME.moods.goods.KINDS).flatMap((kind) => kind.items);
    await db.prepare("INSERT OR IGNORE INTO goods (player, item, token) SELECT p.id, j.value, 'admin' FROM players p, json_each(?2) j WHERE p.nick = ?1").bind(body.unlock, JSON.stringify(items)).run();
    return view(db);
  }
  const amount = body?.amount;
  const cones = body?.cones === true && Boolean(GAME.moods) && body.answer === undefined; // 뽑기권 대신 솔방울을 보낸다
  if (!Number.isInteger(amount) || amount < 0 || amount > (cones ? 10000 : 100)) return json({ error: 'amount' }, 400);
  const add = cones ? 'UPDATE players SET cones = cones + ?1, cone_gifts = cone_gifts + ?1' : 'UPDATE players SET tickets = tickets + ?1, gifted = gifted + ?1';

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
