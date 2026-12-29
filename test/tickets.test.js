import test from 'node:test';
import assert from 'node:assert/strict';
import { openDb } from '../dev-db.js';
import * as admin from '../functions/api/admin.js';
import * as game from '../functions/api/game.js';
import { chargeSlot, nextCharge } from '../core.js';

const send = async (api, env, method, { id, key, body, origin = 'http://game.test' } = {}) => {
  const request = new Request('http://game.test/api', { method, body, headers: { Origin: origin, ...(id && { 'X-Player': id }), ...(key && { 'X-Admin': key }) } });
  const res = await (method === 'POST' ? api.onRequestPost : api.onRequestGet)({ env, request });
  return { status: res.status, ...(await res.json()) };
};
const setup = () => ({ DB: openDb(), ADMIN_KEY: 'secret' });
const join = (env, nick) => send(game, env, 'POST', { body: JSON.stringify({ nick }) });
const pull = (env, id) => send(game, env, 'POST', { id });
const get = (env, id) => send(game, env, 'GET', { id });
const ask = (env, id, request = '') => send(game, env, 'POST', { id, body: JSON.stringify({ request }) });
const manage = (env, body, key = 'secret') => send(admin, env, 'POST', { key, body: JSON.stringify(body) });
const set = (env, sql) => env.DB.prepare(`UPDATE players SET ${sql}`).run();
const at = async (iso, run) => { const real = Date.now; Date.now = () => Date.parse(iso); try { return await run(); } finally { Date.now = real; } };
const withRandom = async (value, run) => { const real = Math.random; Math.random = () => value; try { return await run(); } finally { Math.random = real; } };

test('충전 시각은 한국 시간 0·6·12·18시다', () => {
  const s = (iso) => Date.parse(iso) / 1000;
  assert.equal(chargeSlot(s('2026-12-29T12:00:00+09:00')) - chargeSlot(s('2026-12-29T11:59:59+09:00')), 1);
  assert.equal(chargeSlot(s('2026-12-30T00:00:00+09:00')) - chargeSlot(s('2026-12-29T00:00:00+09:00')), 4);
  assert.deepEqual(['05:59', '06:00', '12:00', '23:00'].map((t) => nextCharge(s(`2026-12-29T${t}:00+09:00`))), [6, 12, 18, 0]);
});

test('가입하면 30장, 시간대마다 10장씩 20장까지 찬다', async () => {
  const env = setup();
  const a = await at('2026-12-29T13:00:00+09:00', () => join(env, 'a'));
  assert.equal(a.tickets, 30);
  await at('2026-12-29T17:59:00+09:00', async () => { await set(env, 'tickets = 3'); assert.equal((await get(env, a.id)).tickets, 3); });
  await at('2026-12-29T18:00:00+09:00', async () => { assert.equal((await get(env, a.id)).tickets, 13); assert.equal((await get(env, a.id)).tickets, 13); });
  await at('2027-01-05T18:00:00+09:00', async () => assert.equal((await get(env, a.id)).tickets, 20));
  await set(env, 'tickets = 45'); // 선물로 넘친 것은 줄지 않는다
  await at('2027-01-06T18:00:00+09:00', async () => assert.equal((await get(env, a.id)).tickets, 45));
});

test('뽑기권이 없으면 뽑을 수 없고 동시에 눌러도 한 장만 쓴다', async () => {
  const env = setup(), a = await join(env, 'a');
  await set(env, 'tickets = 1');
  const out = await Promise.all([pull(env, a.id), pull(env, a.id), pull(env, a.id)]);
  assert.deepEqual(out.map((r) => r.status).sort(), [200, 409, 409]);
  const now = await get(env, a.id);
  assert.deepEqual([now.tickets, Object.values(now.owned).length], [0, 1]);
});

test('중복 조각 10개는 뽑기권 한 장이 된다', async () => {
  const env = setup(), a = await join(env, 'a');
  await withRandom(0, async () => {
    assert.equal((await pull(env, a.id)).shards, 0); // 처음 나온 카드
    for (let i = 1; i <= 9; i++) assert.equal((await pull(env, a.id)).shards, i);
    const last = await pull(env, a.id);
    assert.deepEqual([last.shards, last.tickets], [0, 30 - 11 + 1]);
  });
});

test('SSR 없이 60번 뽑으면 다음은 SSR이고 다시 0부터 센다', async () => {
  const env = setup(), a = await join(env, 'a');
  await withRandom(0, async () => {
    await set(env, 'pity = 59');
    assert.equal((await pull(env, a.id)).pity, 60);
    const sure = await pull(env, a.id);
    assert.equal(sure.pity, 0);
    assert.equal(sure.feed.at(-1).card, sure.card);
  });
});

test('카드를 주지 못하면 뽑기권을 돌려준다', async () => {
  const env = setup(), a = await join(env, 'a');
  env.DB.prepare('DROP TABLE feed').run();
  await withRandom(0.99, () => assert.rejects(pull(env, a.id)));
  assert.deepEqual({ ...(await env.DB.prepare('SELECT tickets, pity FROM players').first()) }, { tickets: 30, pity: 0 });
});

test('요청은 다 썼을 때만, 한 번에 하나, 하루 세 번까지', async () => {
  const env = setup(), a = await join(env, 'a');
  assert.equal((await ask(env, a.id)).request, null);
  await set(env, 'tickets = 0');
  assert.equal((await ask(env, a.id, ` 더\n주세요 ${'가'.repeat(90)}`)).request, 'wait');
  await ask(env, a.id);
  let view = await send(admin, env, 'GET', { key: 'secret' });
  assert.equal(view.waiting.length, 1);
  assert.equal([...view.waiting[0].message].length, 50);
  assert.ok(view.waiting[0].message.startsWith('더 주세요'));
  assert.ok(!JSON.stringify(view).includes(a.id));
  for (let i = 0; i < 2; i++) { await manage(env, { answer: (await send(admin, env, 'GET', { key: 'secret' })).waiting[0].n, amount: 0 }); assert.equal((await ask(env, a.id)).request, 'wait'); }
  await manage(env, { answer: 3, amount: 0 });
  assert.equal((await ask(env, a.id)).status, 429);
  assert.equal((await ask(env, 'nobody')).status, 401);
});

test('승인은 한 번만 들어가고 선물은 한 명이나 모두에게 간다', async () => {
  const env = setup(), a = await join(env, 'a'), b = await join(env, 'b');
  await set(env, 'tickets = 0');
  await ask(env, a.id);
  await manage(env, { answer: 1, amount: 30 });
  await manage(env, { answer: 1, amount: 30 });
  const now = await get(env, a.id);
  assert.deepEqual([now.tickets, now.gifted, now.request], [30, 30, 'ok']);
  await manage(env, { nick: 'b', amount: 5 });
  await manage(env, { all: true, amount: 1 });
  assert.deepEqual([(await get(env, a.id)).tickets, (await get(env, b.id)).tickets], [31, 6]);
  assert.equal((await manage(env, { nick: '없음', amount: 5 })).status, 404);
  for (const body of [null, {}, { all: true }, { all: true, amount: 0 }, { all: true, amount: -5 }, { all: true, amount: 101 }, { all: 1, amount: 5 }, { nick: 'a', amount: 1.5 }]) assert.equal((await manage(env, body)).status, 400, JSON.stringify(body));
});

test('비밀번호가 없거나 틀리면 관리자 기능을 쓸 수 없다', async () => {
  const env = setup();
  for (const key of [undefined, 'wrong', 'secre', 'secret2']) {
    assert.equal((await send(admin, env, 'GET', { key })).status, 401);
    assert.equal((await send(admin, env, 'POST', { key, body: '{"all":true,"amount":5}' })).status, 401);
  }
  assert.equal((await send(admin, env, 'POST', { key: 'secret', body: '{}', origin: 'http://evil.test' })).status, 403);
  assert.equal((await send(admin, { DB: env.DB }, 'GET', { key: 'undefined' })).status, 503);
});

const ten = (env, id) => send(game, env, 'POST', { id, body: '{"count":10}' });
test('10연은 열 장을 쓰고 모자라면 아무것도 쓰지 않는다', async () => {
  const env = setup(), a = await join(env, 'a');
  const out = await ten(env, a.id);
  assert.equal(out.results.length, 10);
  assert.equal(Object.values(out.owned).reduce((x, y) => x + y), 10);
  assert.equal(out.results.filter((r) => r.isNew).length, Object.keys(out.owned).length);
  assert.equal(out.results.filter((r) => r.isFirst).length, Object.keys(out.owned).length);
  await set(env, 'tickets = 19');
  const twice = await Promise.all([ten(env, a.id), ten(env, a.id)]);
  assert.deepEqual(twice.map((r) => r.status).sort(), [200, 409]);
  await set(env, 'tickets = 9, shards = 0');
  assert.equal((await ten(env, a.id)).status, 409);
  assert.equal((await get(env, a.id)).tickets, 9);
});

test('10연에서 같은 카드가 겹쳐도 조각과 최초 기록이 맞다', async () => {
  const env = setup(), a = await join(env, 'a'), b = await join(env, 'b');
  await withRandom(0, async () => {
    const one = await ten(env, a.id);
    assert.deepEqual([one.results.map((r) => r.isNew), one.shards, one.tickets], [[true, ...Array(9).fill(false)], 9, 20]);
    const two = await ten(env, a.id); // 조각 9 + 10 = 19 → 뽑기권 1장과 조각 9
    assert.deepEqual([two.results.some((r) => r.isNew), two.shards, two.tickets], [false, 9, 11]);
    const other = await ten(env, b.id);
    assert.deepEqual([other.results[0].isNew, other.results[0].isFirst, other.cards[0].owners, other.cards[0].pulls], [true, false, 2, 30]);
  });
});

test('10연 도중에도 SSR 보장이 지켜지고 남은 횟수는 그 뒤부터 센다', async () => {
  const env = setup(), a = await join(env, 'a');
  await set(env, 'pity = 55');
  await withRandom(0, async () => {
    const out = await ten(env, a.id); // 여섯 번째가 61번째
    assert.deepEqual([out.feed.length, out.feed[0].card, out.pity], [1, out.results[5].card, 4]);
  });
});

test('새로 시작하면 카드와 닉네임만 바뀌고 뽑기권은 이어진다', async () => {
  const env = setup(), a = await join(env, 'a'), b = await join(env, 'b');
  const again = (id, nick) => send(game, env, 'POST', { id, body: JSON.stringify({ restart: nick }) });
  await withRandom(0, async () => { await ten(env, a.id); await pull(env, b.id); });
  assert.equal((await again(a.id, 'B')).status, 409); // 남의 닉네임이면 아무것도 지우지 않는다
  assert.equal(Object.keys((await get(env, a.id)).owned).length, 1);
  assert.equal((await again(a.id, '<b>')).status, 400);
  assert.equal((await again('nobody', '새이름')).status, 401);
  const now = await again(a.id, '새이름');
  assert.deepEqual([now.nick, now.owned, now.tickets, now.shards, now.players, now.cards[0].owners], ['새이름', {}, 20, 9, 2, 1]);
  assert.equal(Object.keys((await get(env, b.id)).owned).length, 1);
  assert.equal((await join(env, 'a')).status, 200); // 옛 닉네임은 다시 쓸 수 있다
  const fresh = await withRandom(0, () => pull(env, a.id));
  assert.deepEqual([fresh.isNew, fresh.isFirst, fresh.cards[0].owners], [true, false, 2]);
});
