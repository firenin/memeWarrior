// 닉네임 등록, 뽑기, 모두의 콜렉션. 최초 기록을 속일 수 없도록 뽑기는 서버에서 한다.
import data from '../../data/memes.json' with { type: 'json' };
import { draw, versionOf } from '../../core.js';
import { checkNick } from '../../nickname.js';

const version = versionOf(data.cards);
const json = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

const stateQueries = (db, id) => [
  db.prepare('SELECT nick FROM players WHERE id = ?').bind(id),
  db.prepare('SELECT card, count FROM owned WHERE player = ?').bind(id),
  db.prepare('SELECT id, pulls, owners, first_nick AS first FROM cards'),
  db.prepare('SELECT COUNT(*) AS players FROM players'),
  db.prepare('SELECT n, nick, card FROM feed ORDER BY n DESC LIMIT 5'),
];
function toState(out) {
  const [me, owned, cards, count, feed] = out.slice(-5).map((r) => r.results);
  return { version, nick: me[0]?.nick ?? null, owned: Object.fromEntries(owned.map((r) => [r.card, r.count])), cards, players: count[0].players, feed: feed.reverse() };
}

export async function onRequestGet({ request, env }) {
  return json(toState(await env.DB.batch(stateQueries(env.DB, request.headers.get('X-Player') ?? ''))));
}

export async function onRequestPost({ request, env }) {
  if (request.headers.get('Origin') !== new URL(request.url).origin) return json({ error: 'forbidden' }, 403);
  const id = request.headers.get('X-Player');
  return id ? pull(env.DB, id) : join(env.DB, await request.text());
}

async function join(db, text) {
  let value = null;
  try { if (text.length < 200) value = JSON.parse(text)?.nick; } catch { /* 형식 오류로 처리된다 */ }
  const { nick, error } = checkNick(value);
  if (error) return json({ error }, 400);
  const id = crypto.randomUUID();
  const { meta } = await db.prepare('INSERT OR IGNORE INTO players (id, nick) VALUES (?, ?)').bind(id, nick).run();
  if (!meta.changes) return json({ error: 'taken' }, 409);
  return json({ id, ...toState(await db.batch(stateQueries(db, id))) });
}

async function pull(db, id) {
  const player = await db.prepare('SELECT nick FROM players WHERE id = ?').bind(id).first();
  if (!player) return json({ error: 'unknown player' }, 401);
  const card = draw(data.cards);
  // batch는 한 트랜잭션이라 동시에 뽑아도 최초 한 명만 first_nick에 남는다.
  const writes = [
    db.prepare('INSERT INTO owned (player, card, count) VALUES (?, ?, 1) ON CONFLICT DO UPDATE SET count = count + 1').bind(id, card.id),
    db.prepare('INSERT INTO cards (id, pulls, owners, first_nick) VALUES (?, 1, 1, ?) ON CONFLICT DO UPDATE SET pulls = pulls + 1, owners = owners + (SELECT count = 1 FROM owned WHERE player = ? AND card = ?)').bind(card.id, player.nick, id, card.id),
  ];
  if (card.rank === 'SSR') writes.push(db.prepare('INSERT INTO feed (nick, card) VALUES (?, ?)').bind(player.nick, card.id));
  const state = toState(await db.batch([...writes, ...stateQueries(db, id)]));
  return json({ card: card.id, isNew: state.owned[card.id] === 1, isFirst: state.cards.find((c) => c.id === card.id).pulls === 1, ...state });
}
