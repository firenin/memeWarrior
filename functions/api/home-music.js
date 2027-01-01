import { GAME } from '../../game.js';
import data from '../../data/memes.json' with { type: 'json' };

const json = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
const enabled = () => Boolean(GAME.moods?.musicHomes);
const text = (value) => typeof value === 'string' && [...value].length <= 100 && !/[\p{C}<>]/u.test(value.replace(/\n/g, ''));
const positive = (value) => Number.isSafeInteger(value) && value > 0;
const PAGE = 12; // 전체 수를 제한하지 않고 이만큼씩 더 읽는다.

async function knownSong(db, card) {
  return typeof card === 'string' && data.cards.some((song) => song.id === card) && Boolean(await db.prepare('SELECT id FROM cards WHERE id = ? AND pulls > 0').bind(card).first());
}

export async function checkMusic(db, value) {
  if (!enabled() || !value || !text(value.memory) || typeof value.card !== 'string') return false;
  return value.card ? knownSong(db, value.card) : !value.memory.trim();
}

async function notes(db, home, id, before = Number.MAX_SAFE_INTEGER) {
  const rows = (await db.prepare(`SELECT n.n, n.card, n.message, n.reply_to, n.at, p.nick, a.public_id AS author_home,
    n.author = ?2 AS mine, (n.author = ?2 OR h.player = ?2) AS can_remove,
    (h.player = ?2 AND n.author <> ?2) AS can_reply
    FROM home_notes n JOIN homes h ON h.public_id = n.home
    JOIN players p ON p.id = n.author JOIN homes a ON a.player = n.author
    WHERE n.home = ?1 AND n.n < ?3 ORDER BY n.n DESC LIMIT ?4`).bind(home, id ?? '', before, PAGE + 1).all()).results;
  return { items: rows.slice(0, PAGE).map((row) => ({ ...row, mine: Boolean(row.mine), can_remove: Boolean(row.can_remove), can_reply: Boolean(row.can_reply) })), next: rows.length > PAGE ? rows[PAGE - 1].n : null };
}

export async function readHomeMusic(db, home, id) {
  if (!enabled()) return {};
  const [selected, counts] = await db.batch([
    db.prepare('SELECT m.card, m.memory, m.updated FROM home_music m JOIN homes h ON h.player = m.player WHERE h.public_id = ?').bind(home),
    db.prepare('SELECT card, COUNT(*) AS featured FROM home_music GROUP BY card'),
  ]);
  const music = selected.results[0] ?? { card: '', memory: '', updated: 0 }, musicCounts = Object.fromEntries(counts.results.map((row) => [row.card, row.featured]));
  return { music: { ...music, featured: musicCounts[music.card] ?? 0 }, musicCounts, notes: await notes(db, home, id) };
}

export async function onRequestGet({ request, env }) {
  if (!enabled()) return json({ error: 'not found' }, 404);
  const url = new URL(request.url), id = request.headers.get('X-Player') ?? '';
  if (url.searchParams.has('discover')) {
    const before = Number(url.searchParams.get('before') ?? Number.MAX_SAFE_INTEGER), after = url.searchParams.get('after') ?? '';
    if (!positive(before)) return json({ error: 'format' }, 400);
    const rows = (await env.DB.prepare(`SELECT h.public_id, p.nick, m.card, m.memory, m.updated,
      (SELECT COUNT(*) FROM home_music c WHERE c.card = m.card) AS featured
      FROM home_music m JOIN homes h ON h.player = m.player JOIN players p ON p.id = m.player
      WHERE m.player <> ?1 AND (m.updated < ?2 OR (m.updated = ?2 AND h.public_id > ?3))
      ORDER BY m.updated DESC, h.public_id LIMIT ?4`).bind(id, before, after, PAGE + 1).all()).results;
    const items = rows.slice(0, PAGE), last = items.at(-1);
    return json({ homes: items, next: rows.length > PAGE ? { before: last.updated, after: last.public_id } : null });
  }
  const home = url.searchParams.get('home'), before = Number(url.searchParams.get('before') ?? Number.MAX_SAFE_INTEGER);
  if (!home || !positive(before)) return json({ error: 'format' }, 400);
  if (!await env.DB.prepare('SELECT public_id FROM homes WHERE public_id = ?').bind(home).first()) return json({ error: 'not found' }, 404);
  return json({ notes: await notes(env.DB, home, id, before) });
}

export async function onRequestPost({ request, env }) {
  if (!enabled()) return json({ error: 'not found' }, 404);
  if (request.headers.get('Origin') !== new URL(request.url).origin) return json({ error: 'forbidden' }, 403);
  const id = request.headers.get('X-Player');
  if (!id || !await env.DB.prepare('SELECT id FROM players WHERE id = ?').bind(id).first()) return json({ error: 'unknown player' }, 401);
  let body;
  try { const raw = await request.text(); if (raw.length <= 2000) body = JSON.parse(raw); } catch { /* format */ }
  if (!body || typeof body !== 'object') return json({ error: 'format' }, 400);
  if (positive(body.remove)) {
    const row = await env.DB.prepare('SELECT n.home, n.author, h.player AS host FROM home_notes n JOIN homes h ON h.public_id = n.home WHERE n.n = ?').bind(body.remove).first();
    if (!row) return json({ error: 'not found' }, 404);
    if (row.author !== id && row.host !== id) return json({ error: 'forbidden' }, 403);
    await env.DB.prepare('DELETE FROM home_notes WHERE n = ?').bind(body.remove).run();
    return json({ ok: true });
  }
  const note = body.note;
  if (!note || typeof note.home !== 'string' || typeof note.card !== 'string' || !text(note.message) || (!note.card && !note.message.trim()) || (note.replyTo != null && !positive(note.replyTo))) return json({ error: 'format' }, 400);
  const target = await env.DB.prepare('SELECT public_id, player FROM homes WHERE public_id = ?').bind(note.home).first();
  if (!target) return json({ error: 'not found' }, 404);
  if (note.card && !await knownSong(env.DB, note.card)) return json({ error: 'unknown song' }, 400);
  // 답곡은 원래 글을 받은 홈 주인이 그 작성자의 홈에 보낼 때만 연결한다.
  if (note.replyTo != null && !await env.DB.prepare(`SELECT n.n FROM home_notes n JOIN homes h ON h.public_id = n.home
    WHERE n.n = ?1 AND h.player = ?2 AND n.author = ?3`).bind(note.replyTo, id, target.player).first()) return json({ error: 'invalid reply' }, 400);
  await env.DB.prepare('INSERT OR IGNORE INTO homes (player, public_id) VALUES (?, ?)').bind(id, crypto.randomUUID()).run();
  await env.DB.prepare('INSERT INTO home_notes (home, author, card, message, reply_to, at) VALUES (?, ?, ?, ?, ?, unixepoch())').bind(note.home, id, note.card, note.message.trim(), note.replyTo ?? null).run();
  return json({ ok: true });
}
