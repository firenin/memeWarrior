import test from 'node:test';
import assert from 'node:assert/strict';
import { openDb } from '../dev-db.js';
import { agreed } from '../core.js';
import * as highlight from '../functions/api/highlight.js';
import * as game from '../functions/api/game.js';
import data from '../data/memes.json' with { type: 'json' };
import { GAME } from '../game.js';

GAME.song ??= () => ({});
const card = data.cards[0].id;
const send = async (api, env, body, { id, key, origin = 'http://game.test' } = {}) => {
  const request = new Request('http://game.test/api', { method: body ? 'POST' : 'GET', headers: { Origin: origin, ...(id && { 'X-Player': id }), ...(key !== undefined && { 'X-Admin': key }) }, ...(body && { body: JSON.stringify(body) }) });
  const response = await api[body ? 'onRequestPost' : 'onRequestGet']({ request, env });
  return { status: response.status, ...await response.json() };
};

test('비슷한 곳을 고른 사람이 셋 모이면 그 가운데 값을 쓴다', () => {
  assert.deepEqual(agreed([60, 62], 60), { start: null, count: 2 });
  assert.deepEqual(agreed([60, 62, 200], 200), { start: null, count: 1 });
  assert.deepEqual(agreed([60, 62, 65, 200], 62), { start: 62, count: 3 });
  assert.deepEqual(agreed([10, 11, 12, 60, 61, 62, 63], 60).start, 61); // 더 많이 모인 곳
});

test('유저 셋이 모이면 모두에게 바뀌고, 한 사람이 여러 번 골라도 한 명이며, 관리자 값이 먼저다', async () => {
  const env = { DB: openDb(), ADMIN_KEY: 'k' }, ids = [];
  for (const nick of ['하나', '둘', '셋', '넷']) ids.push((await send(game, env, { nick })).id);
  for (const at of [58, 59, 60]) assert.equal((await send(highlight, env, { card, at }, { id: ids[0] })).start, null);
  assert.equal((await send(highlight, env, { card, at: 62 }, { id: ids[1] })).count, 2);
  assert.equal((await send(highlight, env, { card, at: 61 }, { id: ids[2] })).start, 61);
  assert.deepEqual((await send(highlight, env, null, { id: ids[0] })).starts, { [card]: 61 });
  assert.deepEqual((await send(highlight, env, null, { id: ids[0] })).mine, { [card]: 60 });
  assert.equal((await send(highlight, env, { card, at: 150 }, { id: ids[2] })).start, null); // 마음을 바꾸면 다시 둘이 된다
  assert.equal((await send(highlight, env, { card, at: 90 }, { key: 'k' })).start, 90);
  await send(highlight, env, { card, at: 61 }, { id: ids[2] });
  assert.equal((await send(highlight, env, { card, at: 61 }, { id: ids[3] })).start, 90);
});

test('없는 곡, 이상한 값, 모르는 사람, 틀린 비밀번호, 다른 사이트의 요청은 받지 않는다', async () => {
  const env = { DB: openDb(), ADMIN_KEY: 'k' }, { id } = await send(game, env, { nick: '하나' });
  for (const body of [{ card: 'nope', at: 1 }, { card, at: -1 }, { card, at: 1.5 }, { card, at: '1' }, { card, at: 99999 }]) assert.equal((await send(highlight, env, body, { id })).status, 400);
  assert.equal((await send(highlight, env, { card, at: 1 }, { id: 'x' })).status, 401);
  assert.equal((await send(highlight, env, { card, at: 1 }, { id, key: 'bad' })).status, 401);
  assert.equal((await send(highlight, env, { card, at: 1 }, { id, origin: 'http://evil.test' })).status, 403);
  assert.deepEqual((await send(highlight, env, null)).starts, {});
});
