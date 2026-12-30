import test from 'node:test';
import assert from 'node:assert/strict';
import { openDb } from '../dev-db.js';
import * as home from '../functions/api/home.js';
import * as admin from '../functions/api/admin.js';
import * as game from '../functions/api/game.js';
import { GAME } from '../game.js';
import { GAME as SONG } from '../games/song/game.js';

GAME.moods = SONG.moods;
const { GOODS } = { GOODS: SONG.moods.goods }, { EMPTY } = SONG.moods.minimi;
const send = async (api, env, method, id, body) => {
  const request = new Request('http://game.test/api', { method, headers: { Origin: 'http://game.test', ...(id && { 'X-Player': id }) }, ...(body && { body: JSON.stringify(body) }) });
  const response = await api[method === 'GET' ? 'onRequestGet' : 'onRequestPost']({ request, env });
  return { status: response.status, ...await response.json() };
};
const setup = async (cones = 0) => {
  const env = { DB: openDb() }, { id } = await send(game, env, 'POST', null, { nick: '하나' });
  await env.DB.prepare('UPDATE players SET cones = ? WHERE id = ?').bind(cones, id).run();
  return { env, id };
};

test('노래를 뽑으면 첫 발견·새 노래·중복에 따라 솔방울을 받고, 알려 준 수와 저장된 수가 같다', async () => {
  const { env, id } = await setup();
  await env.DB.prepare('UPDATE players SET tickets = 400 WHERE id = ?').bind(id).run();
  let total = 0, kinds = new Set();
  const count = (r) => { kinds.add(r.isFirst ? 'first' : r.isNew ? 'fresh' : 'again'); return r.isFirst ? GOODS.EARN.first : r.isNew ? GOODS.EARN.fresh : GOODS.EARN.again; };
  await send(game, env, 'POST', id);
  total = (await send(game, env, 'GET', id)).cones; assert.equal(total, GOODS.EARN.first);
  const other = (await send(game, env, 'POST', null, { nick: '둘' })).id;
  await env.DB.prepare('UPDATE players SET tickets = 200 WHERE id = ?').bind(other).run();
  for (let i = 0; i < 20; i++) await send(game, env, 'POST', other, { count: 10 });
  for (let i = 0; i < 30; i++) {
    const out = await send(game, env, 'POST', id, { count: 10 });
    assert.equal(out.gained, out.results.reduce((sum, r) => sum + count(r), 0));
    total += out.gained; assert.equal(out.cones, total);
  }
  assert.deepEqual([...kinds].sort(), ['again', 'first', 'fresh']);
});

test('솔방울 열 개로 없는 물건 하나를 받고, 모자라거나 다 모았으면 쓰지 않는다', async () => {
  const { env, id } = await setup(25);
  const one = await send(home, env, 'POST', id, { spin: 'room' }), two = await send(home, env, 'POST', id, { spin: 'room' });
  assert.ok(GOODS.KINDS.room.items.includes(one.item) && one.item !== two.item);
  assert.deepEqual([two.home.cones, two.home.goods.length], [5, 2]);
  assert.deepEqual([(await send(home, env, 'POST', id, { spin: 'room' })).error, (await send(home, env, 'GET', id)).home.cones], ['empty', 5]);
  assert.equal((await send(home, env, 'POST', id, { spin: '__proto__' })).status, 400);
  assert.equal((await send(home, env, 'POST', 'nobody', { spin: 'room' })).status, 401);
  // 모두 모을 때까지 겹치지 않는다
  await env.DB.prepare('UPDATE players SET cones = 5000 WHERE id = ?').bind(id).run();
  for (let i = 2; i < GOODS.KINDS.room.items.length; i++) assert.equal((await send(home, env, 'POST', id, { spin: 'room' })).status, 200);
  const end = await send(home, env, 'POST', id, { spin: 'room' }), now = (await send(home, env, 'GET', id)).home;
  assert.deepEqual([end.error, now.cones, new Set(now.goods).size], ['complete', 5000 - (GOODS.KINDS.room.items.length - 2) * 10, GOODS.KINDS.room.items.length]);
});

test('동시에 눌러도 가진 솔방울보다 많이 뽑을 수 없다', async () => {
  const { env, id } = await setup(20);
  const out = await Promise.all(Array.from({ length: 6 }, () => send(home, env, 'POST', id, { spin: 'minimi' })));
  const now = (await send(home, env, 'GET', id)).home;
  assert.deepEqual([out.filter((r) => r.status === 200).length, now.cones, now.goods.length], [2, 0, 2]);
});

test('뽑지 않은 물건으로는 꾸밀 수 없고, 뽑으면 쓸 수 있으며, 남에게는 지갑이 보이지 않는다', async () => {
  const { env, id } = await setup(10), room = { ...SONG.moods.decor.EMPTY, items: [['sofa', 40, 60, 0]] };
  assert.equal((await send(home, env, 'POST', id, { minimi: { ...EMPTY, hair: 'twin' } })).status, 403);
  assert.equal((await send(home, env, 'POST', id, { decor: room })).status, 403);
  assert.equal((await send(home, env, 'POST', id, { minimi: { ...EMPTY, hair: 'bob', hairColor: 5 } })).status, 200);
  const { item, home: mine } = await send(home, env, 'POST', id, { spin: 'minimi' }), [key, name] = item.split(':');
  assert.equal((await send(home, env, 'POST', id, { minimi: { ...EMPTY, [key]: name } })).home.minimi[key], name);
  const guest = await (await home.onRequestGet({ request: new Request(`http://game.test/api?home=${mine.public_id}`), env })).json();
  assert.deepEqual([guest.home.cones, guest.home.goods], [undefined, undefined]);
});

test('새로 시작하면 솔방울과 물건, 그 물건으로 꾸민 모습도 처음으로 돌아가고, 이미 쓰는 닉네임이면 그대로다', async () => {
  const { env, id } = await setup(30);
  await send(game, env, 'POST', null, { nick: '둘' });
  const { item } = await send(home, env, 'POST', id, { spin: 'minimi' }), [key, name] = item.split(':');
  await send(home, env, 'POST', id, { minimi: { ...EMPTY, [key]: name } });
  assert.equal((await send(game, env, 'POST', id, { restart: '둘' })).status, 409);
  assert.equal((await send(home, env, 'GET', id)).home.goods.length, 1);
  assert.equal((await send(game, env, 'POST', id, { restart: '셋' })).cones, 0);
  const now = (await send(home, env, 'GET', id)).home;
  assert.deepEqual([now.cones, now.goods, now.minimi], [0, [], EMPTY]);
});

test('기본 물건은 처음 모습에 필요한 것을 모두 담고, 뽑기 목록과 겹치지 않는다', () => {
  assert.deepEqual([...GOODS.used('minimi', EMPTY), ...GOODS.used('decor', SONG.moods.decor.EMPTY)], []);
  for (const { items } of Object.values(GOODS.KINDS)) for (const id of items) assert.ok(!GOODS.free(id) && GOODS.nameOf(id));
  console.log(Object.entries(GOODS.KINDS).map(([k, v]) => `${k} ${v.items.length}`).join(' '));
});

test('관리자는 한 사람에게만 모든 아이템을 열어 주고, 그 사람은 바로 쓸 수 있다', async () => {
  const { env, id } = await setup(); env.ADMIN_KEY = 'k';
  const other = (await send(game, env, 'POST', null, { nick: '둘' })).id, items = Object.values(GOODS.KINDS).flatMap((kind) => kind.items);
  const unlock = async (nick, key = 'k') => { const r = await admin.onRequestPost({ env, request: new Request('http://game.test/api/admin', { method: 'POST', headers: { Origin: 'http://game.test', 'X-Admin': key }, body: JSON.stringify({ unlock: nick }) }) }); return { status: r.status, ...await r.json() }; };
  assert.deepEqual([(await unlock('하나', 'x')).status, (await unlock('없는사람')).status], [401, 404]);
  await env.DB.prepare("INSERT INTO goods (player, item, token) VALUES (?, ?, 'mine')").bind(id, items[0]).run(); // 이미 뽑은 물건이 있어도 된다
  await unlock('하나');
  const { players } = await unlock('하나');
  assert.deepEqual(Object.fromEntries(players.map((p) => [p.nick, p.items])), { 하나: items.length, 둘: 0 });
  const wear = items.find((item) => item.startsWith('hat:')).slice(4), minimi = { ...EMPTY, hat: wear };
  assert.equal((await send(home, env, 'POST', id, { minimi })).home.minimi.hat, wear);
  assert.equal((await send(home, env, 'POST', other, { minimi })).status, 403);
});

test('고른 물건을 값만큼 내고 사고, 모자라거나 이미 있으면 솔방울을 쓰지 않는다', async () => {
  const { env, id } = await setup(45), buy = (item) => send(home, env, 'POST', id, { buy: item });
  for (const { items } of Object.values(GOODS.KINDS)) for (const item of items) assert.ok(GOODS.priceOf(item) > 0, item); // 모든 물건을 살 수 있다
  const twin = await buy('hair:twin'), price = GOODS.priceOf('hair:twin');
  assert.deepEqual([twin.status, twin.item, twin.home.cones, twin.home.goods], [200, 'hair:twin', 45 - price, ['hair:twin']]);
  assert.equal((await send(home, env, 'POST', id, { minimi: { ...EMPTY, hair: 'twin' } })).home.minimi.hair, 'twin');
  assert.equal((await buy('hair:twin')).home.cones, 45 - price); // 두 번 눌러도 한 번만 낸다
  for (const wrong of ['hair:bob', 'hair:__proto__', 'nothing', '']) assert.equal((await buy(wrong)).status, 400); // 처음부터 있는 것과 없는 것은 팔지 않는다
  const both = await Promise.all([buy('room:sofa'), buy(GOODS.KINDS.room.items.find((i) => i !== 'room:sofa'))]); // 하나 살 돈으로 둘을 동시에
  assert.deepEqual(both.map((r) => r.status).sort(), [200, 409]);
  assert.equal((await send(home, env, 'GET', id)).home.cones, 45 - price - GOODS.priceOf('room:sofa'));
  assert.equal((await send(home, env, 'POST', 'nobody', { buy: 'room:sofa' })).status, 401);
});

test('관리자가 한 사람이나 모두에게 솔방울을 보내고, 뽑기권은 그대로다', async () => {
  const { env, id } = await setup(5); env.ADMIN_KEY = 'k';
  const other = (await send(game, env, 'POST', null, { nick: '둘' })).id;
  const give = async (body) => { const r = await admin.onRequestPost({ env, request: new Request('http://game.test/api/admin', { method: 'POST', headers: { Origin: 'http://game.test', 'X-Admin': 'k' }, body: JSON.stringify(body) }) }); return { status: r.status, ...await r.json() }; };
  const before = (await send(game, env, 'GET', id)).tickets;
  await give({ nick: '하나', amount: 500, cones: true });
  const { players } = await give({ all: true, amount: 7, cones: true });
  assert.deepEqual(Object.fromEntries(players.map((p) => [p.nick, p.cones])), { 하나: 512, 둘: 7 });
  const now = await send(game, env, 'GET', id);
  assert.deepEqual([now.cones, now.cone_gifts, now.tickets, (await send(game, env, 'GET', other)).cones], [512, 507, before, 7]);
  assert.deepEqual([(await give({ nick: '하나', amount: 10001, cones: true })).status, (await give({ nick: '하나', amount: 101 })).status, (await give({ nick: '없음', amount: 1, cones: true })).status], [400, 400, 404]);
});
