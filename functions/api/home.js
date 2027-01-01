import data from '../../data/memes.json' with { type: 'json' };
import { GAME } from '../../game.js';
import { dayOf } from '../../core.js';
import { checkMusic, readHomeMusic } from './home-music.js';

const json = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
const nowDay = () => dayOf(Date.now() / 1000);
const text = (value, limit) => typeof value === 'string' && [...value].length <= limit && !/[\p{C}<>]/u.test(value.replace(/\n/g, ''));

async function own(db, id) {
  if (!id || !await db.prepare('SELECT id FROM players WHERE id = ?').bind(id).first()) return null;
  await db.prepare('INSERT OR IGNORE INTO homes (player, public_id) VALUES (?, ?)').bind(id, crypto.randomUUID()).run();
  return db.prepare('SELECT public_id FROM homes WHERE player = ?').bind(id).first();
}

async function view(db, publicId, id, extra = {}) {
  // 닉네임과 공개 정보만 반환한다. 인증 값 player는 공개하지 않는다.
  const home = await db.prepare('SELECT h.public_id, p.nick, h.title, h.subtitle, h.intro, h.sign, h.cover, h.note, h.mood, h.decor, h.minimi, h.accent, (SELECT version FROM photos WHERE player = h.player) AS photo, h.player = ?2 AS mine FROM homes h JOIN players p ON p.id = h.player WHERE h.public_id = ?1').bind(publicId, id ?? '').first();
  if (!home) return json({ error: 'not found' }, 404);
  const [owned, visits, guests, friends] = await db.batch([
    db.prepare('SELECT o.card, o.count FROM owned o JOIN homes h ON h.player = o.player WHERE h.public_id = ?').bind(publicId),
    db.prepare('SELECT CAST(TOTAL(CASE WHEN day = ?2 THEN count END) AS INTEGER) AS today, CAST(TOTAL(count) AS INTEGER) AS total FROM home_visits WHERE home = ?1').bind(publicId, nowDay()),
    db.prepare('SELECT g.public_id AS home, p.nick, g.minimi, v.a, v.b, v.dance, v.card, v.start, v.hidden, g.player = ?2 AS mine FROM guests v JOIN homes h ON h.player = v.host JOIN homes g ON g.player = v.player JOIN players p ON p.id = v.player WHERE h.public_id = ?1 AND (v.hidden = 0 OR ?2 IN (v.host, v.player)) ORDER BY v.at, v.rowid').bind(publicId, id ?? ''),
    // 내 홈이면 내 친구와 신청 모두, 남의 홈이면 나와 그 사람의 관계만 나온다
    db.prepare('SELECT o.public_id AS home, p.nick, f.ok, f.player = ?2 AS asked FROM friends f JOIN homes h ON h.public_id = ?1 JOIN homes o ON o.player = CASE WHEN f.player = ?2 THEN f.friend ELSE f.player END JOIN players p ON p.id = o.player WHERE ?2 IN (f.player, f.friend) AND h.player IN (?2, o.player) ORDER BY f.ok, f.at DESC').bind(publicId, id ?? ''),
  ]);
  // 솔방울과 뽑은 물건은 주인에게만 알려 준다
  const wallet = home.mine ? await db.batch([db.prepare('SELECT cones FROM players WHERE id = ?').bind(id), db.prepare('SELECT item FROM goods WHERE player = ?').bind(id)]) : null;
  return json({ ...extra, home: { ...home, ...await readHomeMusic(db, publicId, id), ...(wallet && { cones: wallet[0].results[0].cones, goods: wallet[1].results.map((r) => r.item) }), decor: GAME.moods.decor.read(home.decor), minimi: GAME.moods.minimi.read(home.minimi), mine: Boolean(home.mine), owned: Object.fromEntries(owned.results.map((r) => [r.card, r.count])), visits: visits.results[0], friends: friends.results.map((f) => ({ home: f.home, nick: f.nick, state: f.ok ? 'friend' : f.asked ? 'asked' : 'asking' })), guests: guests.results.map(({ a, b, ...g }) => ({ ...g, minimi: GAME.moods.minimi.read(g.minimi), at: a === null ? null : [a, b], hidden: Boolean(g.hidden), mine: Boolean(g.mine) })) } });
}

// 솔방울로 아직 없는 물건 하나를 뽑는다
async function spin(db, id, kind) {
  const { COST, KINDS } = GAME.moods.goods, home = await own(db, id);
  if (!home) return json({ error: 'unknown player' }, 401);
  for (let tries = 0; tries < 5; tries++) {
    const had = new Set((await db.batch([db.prepare('SELECT item FROM goods WHERE player = ?').bind(id)]))[0].results.map((r) => r.item));
    const left = KINDS[kind].items.filter((item) => !had.has(item));
    if (!left.length) return json({ error: 'complete' }, 409);
    const item = left[Math.floor(Math.random() * left.length)], token = crypto.randomUUID();
    // 솔방울이 있을 때만 물건이 들어가고, 이 뽑기로 물건이 들어갔을 때만 솔방울을 쓴다. 동시에 눌러도 어긋나지 않는다
    const [got] = await db.batch([
      db.prepare('INSERT OR IGNORE INTO goods (player, item, token) SELECT id, ?2, ?3 FROM players WHERE id = ?1 AND cones >= ?4 RETURNING item').bind(id, item, token, COST),
      db.prepare('UPDATE players SET cones = cones - ?3 WHERE id = ?1 AND EXISTS (SELECT 1 FROM goods WHERE player = ?1 AND token = ?2)').bind(id, token, COST),
    ]);
    if (got.results.length) return view(db, home.public_id, id, { item });
    const { cones } = await db.prepare('SELECT cones FROM players WHERE id = ?').bind(id).first();
    if (cones < COST) return json({ error: 'empty' }, 409);
  }
  return json({ error: 'busy' }, 409);
}

// 고른 물건 하나를 솔방울로 산다. 이미 가진 물건이면 솔방울을 쓰지 않는다
async function buy(db, id, item) {
  const { KINDS, priceOf } = GAME.moods.goods, home = await own(db, id), token = crypto.randomUUID();
  if (!home) return json({ error: 'unknown player' }, 401);
  if (!Object.values(KINDS).some(({ items }) => items.includes(item))) return json({ error: 'format' }, 400);
  await db.batch([
    db.prepare('INSERT OR IGNORE INTO goods (player, item, token) SELECT id, ?2, ?3 FROM players WHERE id = ?1 AND cones >= ?4').bind(id, item, token, priceOf(item)),
    db.prepare('UPDATE players SET cones = cones - ?3 WHERE id = ?1 AND EXISTS (SELECT 1 FROM goods WHERE player = ?1 AND token = ?2)').bind(id, token, priceOf(item)),
  ]);
  const has = await db.prepare('SELECT 1 FROM goods WHERE player = ? AND item = ?').bind(id, item).first();
  return has ? view(db, home.public_id, id, { item }) : json({ error: 'empty' }, 409);
}

const PAIR = '((player = ?1 AND friend = ?2) OR (player = ?2 AND friend = ?1))';
// 친구를 신청하거나 받아들이고(friend), 끊거나 물린다(unfriend). 친구 방에는 내 캐릭터를 두고 오고(leave) 데려온다(take)
const TIES = {
  // 상대가 먼저 신청했으면 받아들인 것이 된다
  friend: (db, me, other) => [
    db.prepare('UPDATE friends SET ok = 1 WHERE player = ?2 AND friend = ?1').bind(me, other),
    db.prepare('INSERT OR IGNORE INTO friends (player, friend, at) SELECT ?1, ?2, unixepoch() WHERE NOT EXISTS (SELECT 1 FROM friends WHERE player = ?2 AND friend = ?1)').bind(me, other),
  ],
  unfriend: (db, me, other) => [
    db.prepare(`DELETE FROM friends WHERE ${PAIR}`).bind(me, other),
    db.prepare('DELETE FROM guests WHERE (host = ?1 AND player = ?2) OR (host = ?2 AND player = ?1)').bind(me, other),
  ],
  take: (db, me, other) => [db.prepare('DELETE FROM guests WHERE host = ?2 AND player = ?1').bind(me, other)],
};
async function tie(db, id, kind, target, setting) {
  if (typeof target !== 'string') return json({ error: 'format' }, 400);
  if (!await own(db, id)) return json({ error: 'unknown player' }, 401);
  const other = await db.prepare('SELECT player FROM homes WHERE public_id = ?').bind(target).first();
  if (!other) return json({ error: 'not found' }, 404);
  if (other.player === id) return json({ error: 'own home' }, 400);
  if (kind === 'leave') {
    const guest = setting ?? { dance: '', card: '', start: 0 };
    if (!guest || typeof guest.dance !== 'string' || typeof guest.card !== 'string' || !Number.isInteger(guest.start) || guest.start < 0 || guest.start > 7200) return json({ error: 'format' }, 400);
    if (guest.dance && !Object.hasOwn(GAME.moods.minimi.PARTS.dance.items, guest.dance)) return json({ error: 'format' }, 400);
    if (guest.dance && !GAME.moods.goods.free(`dance:${guest.dance}`) && !await db.prepare('SELECT item FROM goods WHERE player = ? AND item = ?').bind(id, `dance:${guest.dance}`).first()) return json({ error: 'not owned' }, 403);
    if (guest.card && (!data.cards.some((c) => c.id === guest.card) || !await db.prepare('SELECT card FROM owned WHERE player = ? AND card = ? AND count > 0').bind(id, guest.card).first())) return json({ error: 'not owned' }, 403);
    if (!await db.prepare(`SELECT 1 FROM friends WHERE ok = 1 AND ${PAIR}`).bind(id, other.player).first()) return json({ error: 'not friend' }, 403);
    await db.prepare(`INSERT INTO guests (host, player, at, dance, card, start) SELECT ?2, ?1, unixepoch(), ?3, ?4, ?5 WHERE EXISTS (SELECT 1 FROM friends WHERE ok = 1 AND ${PAIR}) ON CONFLICT(host, player) DO UPDATE SET dance = excluded.dance, card = excluded.card, start = excluded.start`).bind(id, other.player, guest.dance, guest.card, guest.start).run();
  } else await db.batch(TIES[kind](db, id, other.player));
  return view(db, target, id);
}
// 방 주인이 정하는 것은 자리와 숨기기뿐이다. 행동·노래·외형은 받지 않는다
function placed(list) {
  const { decor, minimi, goods } = GAME.moods, needs = [];
  if (!Array.isArray(list)) return null;
  for (const g of list) {
    if (!g || typeof g !== 'object' || typeof g.home !== 'string' || typeof g.hidden !== 'boolean' || ['dance', 'card', 'start', 'minimi'].some((key) => Object.hasOwn(g, key))) return null;
    if (g.at !== null && !(Array.isArray(g.at) && g.at.length === 2 && g.at.every(Number.isInteger) && decor.fit('me', ...g.at).every((n, i) => i > 1 || n === g.at[i]))) return null;
  }
  return needs;
}

export async function onRequestGet({ request, env }) {
  if (!GAME.moods) return json({ error: 'not found' }, 404);
  const id = request.headers.get('X-Player'), url = new URL(request.url);
  let publicId = url.searchParams.get('home');
  if (!publicId && url.searchParams.has('nick')) {
    const row = await env.DB.prepare('SELECT id FROM players WHERE nick = ?').bind(url.searchParams.get('nick').slice(0, 40)).first();
    if (!row) return json({ error: 'not found' }, 404);
    publicId = (await own(env.DB, row.id)).public_id;
  }
  if (!publicId) {
    const row = await own(env.DB, id);
    if (!row) return json({ error: 'unknown player' }, 401);
    publicId = row.public_id;
  }
  return view(env.DB, publicId, id);
}

export async function onRequestPost({ request, env }) {
  if (!GAME.moods) return json({ error: 'not found' }, 404);
  if (request.headers.get('Origin') !== new URL(request.url).origin) return json({ error: 'forbidden' }, 403);
  const raw = await request.text();
  let body;
  try { if (raw.length <= 8000) body = JSON.parse(raw); } catch { /* bad request */ }
  if (!body || typeof body !== 'object') return json({ error: 'bad request' }, 400);
  const id = request.headers.get('X-Player');
  if (typeof body.visit === 'string') {
    const home = await env.DB.prepare('SELECT public_id, player FROM homes WHERE public_id = ?').bind(body.visit).first();
    if (!home) return json({ error: 'not found' }, 404);
    if (home.player !== id) await env.DB.prepare('INSERT INTO home_visits (home, day, count) VALUES (?, ?, 1) ON CONFLICT (home, day) DO UPDATE SET count = count + 1').bind(home.public_id, nowDay()).run();
    return view(env.DB, home.public_id, id);
  }
  for (const kind of [...Object.keys(TIES), 'leave']) if (body[kind] !== undefined) return tie(env.DB, id, kind, body[kind], body.guest);
  if (typeof body.spin === 'string') return Object.hasOwn(GAME.moods.goods.KINDS, body.spin) ? spin(env.DB, id, body.spin) : json({ error: 'format' }, 400);
  if (typeof body.buy === 'string') return buy(env.DB, id, body.buy);
  // 방, 캐릭터, 프로필은 따로 저장한다. 보낸 것만 바뀐다
  const set = {}, needs = [];
  if (body.music !== undefined && !await checkMusic(env.DB, body.music)) return json({ error: 'format' }, 400);
  for (const part of ['decor', 'minimi']) if (body[part] !== undefined) {
    const clean = GAME.moods[part].check(body[part]);
    if (!clean) return json({ error: 'format' }, 400);
    set[part] = JSON.stringify(clean);
    needs.push(...GAME.moods.goods.used(part, clean));
  }
  if (body.profile !== undefined) {
    const { cover, accent } = body.profile ?? {};
    for (const [key, limit] of Object.entries({ title: 30, subtitle: 60, intro: 100, sign: 60, note: 24, mood: 10 })) {
      if (!text(body.profile?.[key], limit)) return json({ error: 'format' }, 400);
      set[key] = body.profile[key].trim();
    }
    if (!Number.isInteger(cover) || cover < 0 || cover >= GAME.moods.homeCovers.length || typeof accent !== 'string' || !/^#[\da-f]{6}$/i.test(accent)) return json({ error: 'format' }, 400);
    Object.assign(set, { cover, accent });
  }
  if (body.guests !== undefined) {
    const extra = placed(body.guests);
    if (!extra) return json({ error: 'format' }, 400);
    needs.push(...extra);
  }
  const keys = Object.keys(set); // 위에서 정한 이름만 들어간다
  if (!keys.length && !body.guests && body.music === undefined) return json({ error: 'format' }, 400);
  const row = await own(env.DB, id);
  if (!row) return json({ error: 'unknown player' }, 401);
  if (needs.length) { // 뽑지 않은 물건으로는 꾸밀 수 없다
    const had = new Set((await env.DB.batch([env.DB.prepare('SELECT item FROM goods WHERE player = ?').bind(id)]))[0].results.map((r) => r.item));
    if (needs.some((item) => !had.has(item))) return json({ error: 'not owned' }, 403);
  }
  // 수정 대상은 인증 헤더로만 결정한다. 공개 ID를 보내도 남의 홈은 바뀌지 않는다.
  if (body.guests?.length) await env.DB.batch(body.guests.map((g) => env.DB.prepare('UPDATE guests SET a = ?3, b = ?4, hidden = ?5 WHERE host = ?1 AND player = (SELECT player FROM homes WHERE public_id = ?2)').bind(id, g.home, g.at?.[0] ?? null, g.at?.[1] ?? null, Number(g.hidden))));
  const writes = keys.length ? [env.DB.prepare(`UPDATE homes SET ${keys.map((key) => `${key} = ?`).join(', ')} WHERE player = ?`).bind(...Object.values(set), id)] : [];
  if (body.music !== undefined) writes.push(body.music.card
    ? env.DB.prepare('INSERT INTO home_music (player, card, memory, updated) VALUES (?, ?, ?, unixepoch()) ON CONFLICT(player) DO UPDATE SET card = excluded.card, memory = excluded.memory, updated = excluded.updated').bind(id, body.music.card, body.music.memory.trim())
    : env.DB.prepare('DELETE FROM home_music WHERE player = ?').bind(id));
  if (writes.length) await env.DB.batch(writes);
  return view(env.DB, row.public_id, id);
}
