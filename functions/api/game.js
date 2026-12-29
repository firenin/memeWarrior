// 닉네임 등록, 뽑기, 모두의 콜렉션. 최초 기록을 속일 수 없도록 뽑기는 서버에서 한다.
import data from '../../data/memes.json' with { type: 'json' };
import { TICKETS, chargeSlot, draw, versionOf } from '../../core.js';
import { checkNick } from '../../nickname.js';

const version = versionOf(data.cards);
const json = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

const ONLINE = 90; // 이 시간(초) 안에 소식이 있으면 접속 중으로 본다
const seconds = () => Math.floor(Date.now() / 1000);
// 화면이 8초마다 물어보므로 30초에 한 번만 적어 DB 쓰기를 아낀다
const touch = (db, id, now = seconds()) =>
  db.prepare('UPDATE players SET came = CASE WHEN seen < ?1 THEN ?2 ELSE came END, seen = ?2 WHERE id = ?3 AND seen < ?4').bind(now - ONLINE, now, id, now - 30);

// 지난 시간대만큼 뽑기권을 채운다. 최대치보다 많이 가진 사람은 그대로 둔다
const charge = (db, id) =>
  db.prepare('UPDATE players SET tickets = MAX(tickets, MIN(?1, tickets + ?2 * (?3 - slot))), slot = ?3 WHERE id = ?4 AND slot < ?3').bind(TICKETS.max, TICKETS.charge, chargeSlot(seconds()), id);

const stateQueries = (db, id) => [
  db.prepare('SELECT nick, tickets, shards, pity, gifted, (SELECT status FROM requests WHERE player = players.id ORDER BY n DESC LIMIT 1) AS request FROM players WHERE id = ?').bind(id),
  db.prepare('SELECT card, count FROM owned WHERE player = ?').bind(id),
  db.prepare('SELECT id, pulls, owners, first_nick AS first FROM cards'),
  db.prepare('SELECT COUNT(*) AS players FROM players'),
  db.prepare('SELECT n, nick, card FROM feed ORDER BY n DESC LIMIT 5'),
  db.prepare('SELECT nick FROM players WHERE seen >= ? ORDER BY came DESC, rowid DESC LIMIT 50').bind(seconds() - ONLINE),
];
function toState(out) {
  const [me, owned, cards, count, feed, online] = out.slice(-6).map((r) => r.results);
  return { version, nick: null, ...me[0], owned: Object.fromEntries(owned.map((r) => [r.card, r.count])), cards, players: count[0].players, feed: feed.reverse(), online: online.map((r) => r.nick) };
}

export async function onRequestGet({ request, env }) {
  const id = request.headers.get('X-Player') ?? '';
  return json(toState(await env.DB.batch([touch(env.DB, id), charge(env.DB, id), ...stateQueries(env.DB, id)])));
}

export async function onRequestPost({ request, env }) {
  if (request.headers.get('Origin') !== new URL(request.url).origin) return json({ error: 'forbidden' }, 403);
  const id = request.headers.get('X-Player');
  const text = await request.text();
  if (!id) return join(env.DB, text);
  return text ? ask(env.DB, id, text) : pull(env.DB, id);
}

async function join(db, text) {
  let value = null;
  try { if (text.length < 200) value = JSON.parse(text)?.nick; } catch { /* 형식 오류로 처리된다 */ }
  const { nick, error } = checkNick(value);
  if (error) return json({ error }, 400);
  const id = crypto.randomUUID();
  const { meta } = await db.prepare('INSERT OR IGNORE INTO players (id, nick, tickets, slot) VALUES (?, ?, ?, ?)').bind(id, nick, TICKETS.join, chargeSlot(seconds())).run();
  if (!meta.changes) return json({ error: 'taken' }, 409);
  return json({ id, ...toState(await db.batch([touch(db, id), ...stateQueries(db, id)])) });
}

// 뽑기권을 다 썼을 때 관리자에게 요청한다. 대기 중인 요청은 하나, 하루 세 번까지
async function ask(db, id, text) {
  let message = null;
  try { if (text.length < 500) message = JSON.parse(text)?.request; } catch { /* 형식 오류로 처리된다 */ }
  if (typeof message !== 'string') return json({ error: 'bad request' }, 400);
  message = [...message.replace(/[\p{C}\s]+/gu, ' ').trim()].slice(0, 50).join('');
  const now = seconds(), today = now - ((now + 9 * 3600) % 86400);
  const out = await db.batch([
    charge(db, id),
    db.prepare("INSERT INTO requests (player, message, at) SELECT id, ?2, ?3 FROM players WHERE id = ?1 AND tickets = 0 AND NOT EXISTS (SELECT 1 FROM requests WHERE player = ?1 AND status = 'wait') AND (SELECT COUNT(*) FROM requests WHERE player = ?1 AND at >= ?4) < 3 RETURNING n").bind(id, message, now, today),
    ...stateQueries(db, id),
  ]);
  const state = toState(out);
  if (!state.nick) return json({ error: 'unknown player' }, 401);
  if (!out[1].results.length && !state.tickets && state.request !== 'wait') return json({ error: 'too many' }, 429);
  return json(state);
}

async function pull(db, id) {
  // 뽑기권을 먼저 한 장 쓴다. 한 문장이라 동시에 눌러도 가진 것보다 많이 쓸 수 없다
  const [, spent, known] = await db.batch([
    charge(db, id),
    db.prepare('UPDATE players SET tickets = tickets - 1, pity = pity + 1 WHERE id = ? AND tickets > 0 RETURNING nick, pity').bind(id),
    db.prepare('SELECT nick FROM players WHERE id = ?').bind(id),
  ]);
  if (!known.results.length) return json({ error: 'unknown player' }, 401);
  if (!spent.results.length) return json({ error: 'empty' }, 409);
  const { nick, pity } = spent.results[0];
  const card = draw(data.cards, Math.random, pity > TICKETS.pity ? 'SSR' : null);
  // batch는 한 트랜잭션이라 동시에 뽑아도 최초 한 명만 first_nick에 남는다.
  const writes = [
    db.prepare('INSERT INTO owned (player, card, count) VALUES (?, ?, 1) ON CONFLICT DO UPDATE SET count = count + 1').bind(id, card.id),
    db.prepare('INSERT INTO cards (id, pulls, owners, first_nick) VALUES (?, 1, 1, ?) ON CONFLICT DO UPDATE SET pulls = pulls + 1, owners = owners + (SELECT count = 1 FROM owned WHERE player = ? AND card = ?)').bind(card.id, nick, id, card.id),
    // 중복이면 조각 하나, 다 모이면 바로 뽑기권 한 장으로 바뀐다
    db.prepare('UPDATE players SET tickets = tickets + CAST((shards + d.dup) / ?3 AS INTEGER), shards = (shards + d.dup) % ?3 FROM (SELECT count > 1 AS dup FROM owned WHERE player = ?1 AND card = ?2) AS d WHERE id = ?1').bind(id, card.id, TICKETS.shards),
  ];
  if (card.rank === 'SSR') writes.push(
    db.prepare('INSERT INTO feed (nick, card) VALUES (?, ?)').bind(nick, card.id),
    db.prepare('UPDATE players SET pity = 0 WHERE id = ?').bind(id),
  );
  let state;
  try { state = toState(await db.batch([touch(db, id), ...writes, ...stateQueries(db, id)])); }
  catch (error) { // 카드를 주지 못했으면 뽑기권을 돌려준다
    await db.prepare('UPDATE players SET tickets = tickets + 1, pity = pity - 1 WHERE id = ?').bind(id).run();
    throw error;
  }
  return json({ card: card.id, isNew: state.owned[card.id] === 1, isFirst: state.cards.find((c) => c.id === card.id).pulls === 1, ...state });
}
