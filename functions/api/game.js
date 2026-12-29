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
  if (!text) return pull(env.DB, id);
  let body = null;
  try { if (text.length < 500) body = JSON.parse(text); } catch { /* 형식 오류로 처리된다 */ }
  if (body?.count === 10) return pull(env.DB, id, 10);
  if (typeof body?.restart === 'string') return restart(env.DB, id, body.restart);
  if (typeof body?.request === 'string') return ask(env.DB, id, body.request);
  return json({ error: 'bad request' }, 400);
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

// 새로 시작하기: 카드를 모두 지우고 닉네임을 바꾼다.
// 뽑기권, 조각, 요청 횟수는 이어진다. 그러지 않으면 누를 때마다 가입 선물을 다시 받게 된다
async function restart(db, id, value) {
  const { nick, error } = checkNick(value);
  if (error) return json({ error }, 400);
  const renamed = 'EXISTS (SELECT 1 FROM players WHERE id = ?1 AND nick = ?2)'; // 이미 쓰는 닉네임이면 아무것도 지우지 않는다
  const state = toState(await db.batch([
    db.prepare('UPDATE OR IGNORE players SET nick = ?2 WHERE id = ?1').bind(id, nick),
    db.prepare(`UPDATE cards SET owners = owners - 1 WHERE id IN (SELECT card FROM owned WHERE player = ?1) AND ${renamed}`).bind(id, nick),
    db.prepare(`DELETE FROM owned WHERE player = ?1 AND ${renamed}`).bind(id, nick),
    charge(db, id),
    ...stateQueries(db, id),
  ]));
  if (!state.nick) return json({ error: 'unknown player' }, 401);
  return state.nick === nick ? json(state) : json({ error: 'taken' }, 409);
}

// 뽑기권을 다 썼을 때 관리자에게 요청한다. 대기 중인 요청은 하나, 하루 세 번까지
async function ask(db, id, text) {
  const message = [...text.replace(/[\p{C}\s]+/gu, ' ').trim()].slice(0, 50).join('');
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

// 한 장 또는 열 장(10연)을 뽑는다
async function pull(db, id, amount = 1) {
  // 뽑기권을 먼저 쓴다. 한 문장이라 동시에 눌러도 가진 것보다 많이 쓸 수 없다
  const [, spent, known] = await db.batch([
    charge(db, id),
    db.prepare('UPDATE players SET tickets = tickets - ?2, pity = pity + ?2 WHERE id = ?1 AND tickets >= ?2 RETURNING nick, pity').bind(id, amount),
    db.prepare('SELECT nick FROM players WHERE id = ?').bind(id),
  ]);
  if (!known.results.length) return json({ error: 'unknown player' }, 401);
  if (!spent.results.length) return json({ error: 'empty' }, 409);
  const { nick } = spent.results[0];
  let pity = spent.results[0].pity - amount;
  const drawn = Array.from({ length: amount }, () => {
    const card = draw(data.cards, Math.random, ++pity > TICKETS.pity ? 'SSR' : null);
    if (card.rank === 'SSR') pity = 0;
    return card;
  });
  const times = {}; // 카드마다 이번에 나온 수
  for (const { id: card } of drawn) times[card] = (times[card] ?? 0) + 1;

  // batch는 한 트랜잭션이라 동시에 뽑아도 최초 한 명만 first_nick에 남는다.
  const writes = Object.entries(times).flatMap(([card, n]) => [
    db.prepare('INSERT INTO owned (player, card, count) VALUES (?1, ?2, ?3) ON CONFLICT DO UPDATE SET count = count + ?3').bind(id, card, n),
    db.prepare('INSERT INTO cards (id, pulls, owners, first_nick) VALUES (?1, ?2, 1, ?3) ON CONFLICT DO UPDATE SET pulls = pulls + ?2, owners = owners + (SELECT count = ?2 FROM owned WHERE player = ?4 AND card = ?1)').bind(card, n, nick, id),
  ]);
  // 중복이면 조각 하나, 다 모이면 바로 뽑기권 한 장으로 바뀐다. 가진 수가 이번에 나온 수와 같으면 한 장은 새 카드다
  writes.push(db.prepare('UPDATE players SET tickets = tickets + CAST((shards + d.dup) / ?3 AS INTEGER), shards = (shards + d.dup) % ?3 FROM (SELECT SUM(j.value - (o.count = j.value)) AS dup FROM json_each(?2) AS j JOIN owned AS o ON o.player = ?1 AND o.card = j.key) AS d WHERE id = ?1').bind(id, JSON.stringify(times), TICKETS.shards));
  const best = drawn.filter((c) => c.rank === 'SSR');
  for (const card of best) writes.push(db.prepare('INSERT INTO feed (nick, card) VALUES (?, ?)').bind(nick, card.id));
  if (best.length) writes.push(db.prepare('UPDATE players SET pity = ? WHERE id = ?').bind(pity, id));
  let state;
  try { state = toState(await db.batch([touch(db, id), ...writes, ...stateQueries(db, id)])); }
  catch (error) { // 카드를 주지 못했으면 뽑기권을 돌려준다
    await db.prepare('UPDATE players SET tickets = tickets + ?2, pity = MAX(0, pity - ?2) WHERE id = ?1').bind(id, amount).run();
    throw error;
  }
  const left = { ...times };
  const results = drawn.map(({ id: card }) => {
    const later = --left[card]; // 이번 묶음에서 이 뒤에 또 나온 수
    return { card, isNew: state.owned[card] - later === 1, isFirst: state.cards.find((c) => c.id === card).pulls - later === 1 };
  });
  return json({ ...(amount === 1 ? results[0] : { results }), ...state });
}
