import test from 'node:test';
import assert from 'node:assert/strict';
import { openDb } from '../dev-db.js';
import * as game from '../functions/api/game.js';
import { GAME } from '../game.js';

const send = async (env, id, body) => {
  const request = new Request('http://game.test/api/game', { method: 'POST', headers: { Origin: 'http://game.test', ...(id && { 'X-Player': id }) }, ...(body && { body: JSON.stringify(body) }) });
  const response = await game.onRequestPost({ request, env });
  return { status: response.status, ...await response.json() };
};

test('새로 시작하면 뽑기권이 처음처럼 30장이 되고, 이미 쓰는 닉네임이면 아무것도 바뀌지 않는다', async () => {
  const env = { DB: openDb() }, { id } = await send(env, null, { nick: '첫째' });
  await send(env, null, { nick: '둘째' });
  for (let i = 0; i < 3; i++) await send(env, id, { count: 10 });
  GAME.freshTickets = true;
  try {
    const before = await env.DB.prepare('SELECT tickets, shards, pity FROM players WHERE id = ?').bind(id).first();
    assert.ok(before.tickets < 30);
    assert.equal((await send(env, id, { restart: '둘째' })).status, 409);
    assert.deepEqual(await env.DB.prepare('SELECT tickets, shards, pity FROM players WHERE id = ?').bind(id).first(), before);
    const fresh = await send(env, id, { restart: '새사람' });
    assert.deepEqual([fresh.nick, fresh.tickets, fresh.shards, fresh.pity, fresh.owned], ['새사람', 30, 0, 0, {}]);
    await env.DB.prepare('UPDATE players SET tickets = 45 WHERE id = ?').bind(id).run();
    assert.equal((await send(env, id, { restart: '또새사람' })).tickets, 45);
  } finally { delete GAME.freshTickets; }
});
