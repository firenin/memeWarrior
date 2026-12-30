// 하이라이트 위치: 관리자가 고르면 바로, 유저는 비슷한 곳을 고른 사람이 모이면 모두에게 바뀐다
import data from '../../data/memes.json' with { type: 'json' };
import { GAME } from '../../game.js';
import { VOTE_GAP, agreed } from '../../core.js';
import { refuse } from './admin.js';

const json = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
const pairs = (rows) => Object.fromEntries(rows.map((r) => [r.card, r.at]));

export async function onRequestGet({ request, env }) {
  if (!GAME.song) return json({ error: 'not found' }, 404);
  const [starts, mine] = await env.DB.batch([
    env.DB.prepare('SELECT card, at FROM highlights'),
    env.DB.prepare('SELECT card, at FROM marks WHERE player = ?').bind(request.headers.get('X-Player') ?? ''),
  ]);
  return json({ starts: pairs(starts.results), mine: pairs(mine.results) });
}

export async function onRequestPost({ request, env }) {
  if (!GAME.song) return json({ error: 'not found' }, 404);
  if (request.headers.get('Origin') !== new URL(request.url).origin) return json({ error: 'forbidden' }, 403);
  const raw = await request.text(), db = env.DB;
  let body;
  try { if (raw.length <= 200) body = JSON.parse(raw); } catch { /* bad request */ }
  if (!Number.isInteger(body?.at) || body.at < 0 || body.at > 7200 || !data.cards.some((c) => c.id === body.card)) return json({ error: 'format' }, 400);
  const { card, at } = body;
  if (request.headers.has('X-Admin')) {
    const refused = await refuse(request, env);
    if (refused) return refused;
    await db.prepare('INSERT INTO highlights (card, at, admin) VALUES (?1, ?2, 1) ON CONFLICT (card) DO UPDATE SET at = ?2, admin = 1').bind(card, at).run();
    return json({ start: at, admin: true });
  }
  const { meta } = await db.prepare('INSERT INTO marks (card, player, at) SELECT ?1, id, ?3 FROM players WHERE id = ?2 ON CONFLICT (card, player) DO UPDATE SET at = ?3').bind(card, request.headers.get('X-Player') ?? '', at).run();
  if (!meta.changes) return json({ error: 'unknown player' }, 401);
  const { results } = await db.prepare('SELECT at FROM marks WHERE card = ?').bind(card).all();
  const { start, count } = agreed(results.map((r) => r.at), at);
  await (start === null ? db.prepare('DELETE FROM highlights WHERE card = ? AND admin = 0').bind(card)
    : db.prepare('INSERT INTO highlights (card, at, admin) VALUES (?1, ?2, 0) ON CONFLICT (card) DO UPDATE SET at = ?2 WHERE admin = 0').bind(card, start)).run();
  const now = await db.prepare('SELECT at, admin FROM highlights WHERE card = ?').bind(card).first();
  return json({ start: now?.at ?? null, admin: Boolean(now?.admin), count, need: VOTE_GAP });
}
