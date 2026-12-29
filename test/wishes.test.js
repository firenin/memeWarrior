import test from 'node:test';
import assert from 'node:assert/strict';
import { openDb } from '../dev-db.js';
import data from '../data/memes.json' with { type: 'json' };
import * as admin from '../functions/api/admin.js';
import * as game from '../functions/api/game.js';
import { GAME } from '../game.js';

GAME.wishes = true;
const send = async (api, env, method, { id, key, body } = {}) => {
  const res = await (method === 'POST' ? api.onRequestPost : api.onRequestGet)({ env, request: new Request('http://game.test/api', { method, body: body && JSON.stringify(body), headers: { Origin: 'http://game.test', ...(id && { 'X-Player': id }), ...(key && { 'X-Admin': key }) } }) });
  return { status: res.status, ...(await res.json()) };
};
const setup = async () => { const env = { DB: openDb(), ADMIN_KEY: 'k' }; return { env, id: (await send(game, env, 'POST', { body: { nick: 'a' } })).id }; };

test('노래를 요청하고 관리자가 답하면 내 목록에 보인다', async () => {
  const { env, id } = await setup();
  const ask = (title, artist, memo) => send(game, env, 'POST', { id, body: { title, artist, memo } });
  assert.deepEqual((await ask(' 새  노래 ', '가수', '좋아요')).wishes, [{ title: '새 노래', artist: '가수', status: 'wait' }]);
  assert.deepEqual([(await ask('새노래!', '가 수')).error, (await ask('  ', '가수')).error, (await ask('!!', '?')).error], ['asked', 'format', 'format']);
  const [wish] = (await send(admin, env, 'GET', { key: 'k' })).wishes;
  assert.deepEqual([wish.nick, wish.title, wish.memo, wish.status], ['a', '새 노래', '좋아요', 'wait']);
  assert.equal((await send(admin, env, 'POST', { key: '아님'.length + 'x', body: { wish: wish.n, status: 'ok' } })).status, 401);
  assert.equal((await send(admin, env, 'POST', { key: 'k', body: { wish: wish.n, status: 'ok' } })).wishes[0].status, 'ok');
  assert.equal((await send(game, env, 'GET', { id })).wishes[0].status, 'ok');
  assert.deepEqual((await send(game, env, 'GET')).wishes, []); // 남의 요청은 보이지 않는다
});

test('이미 있는 노래와 하루 다섯 곡을 넘는 요청은 받지 않는다', async () => {
  const { env, id } = await setup();
  data.cards[0].by = '어떤 가수';
  try { assert.equal((await send(game, env, 'POST', { id, body: { title: data.cards[0].name.toUpperCase(), artist: '어떤가수' } })).error, 'exists'); }
  finally { delete data.cards[0].by; }
  const out = [];
  for (let i = 0; i < 6; i++) out.push((await send(game, env, 'POST', { id, body: { title: `노래${i}`, artist: '가수' } })).status);
  assert.deepEqual(out, [200, 200, 200, 200, 200, 429]);
  assert.equal((await send(game, env, 'POST', { id: 'nobody', body: { title: 'x', artist: 'y' } })).status, 401);
});
