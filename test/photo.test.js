import test from 'node:test';
import assert from 'node:assert/strict';
import { openDb } from '../dev-db.js';
import * as photo from '../functions/api/photo.js';
import * as home from '../functions/api/home.js';
import * as admin from '../functions/api/admin.js';
import * as game from '../functions/api/game.js';
import { GAME } from '../game.js';
import { GAME as SONG } from '../games/song/game.js';

GAME.moods = SONG.moods;
const call = async (api, env, method, { id, query = '', body, origin = 'http://game.test', key } = {}) => {
  const request = new Request(`http://game.test/api${query}`, { method, headers: { Origin: origin, ...(id && { 'X-Player': id }), ...(key && { 'X-Admin': key }) }, ...(body && { body: body instanceof Uint8Array ? body : JSON.stringify(body) }) });
  return api[method === 'GET' ? 'onRequestGet' : 'onRequestPost']({ request, env });
};
// 머리말(APP0) 뒤에 그림이 오는 가장 작은 모양
const jpeg = (mark = 0xe0, fill = 7, size = 200) => Uint8Array.from([0xff, 0xd8, 0xff, mark, 0, 4, 1, 1, 0xff, 0xda, ...Array(size).fill(fill), 0xff, 0xd9]);
const join = async (env, nick) => (await (await call(game, env, 'POST', { body: { nick } })).json()).id;
const mine = async (env, id) => (await (await call(home, env, 'GET', { id })).json()).home;

test('올린 사진이 그대로 보이고, 바꾸거나 빼면 바로 바뀐다', async () => {
  const env = { DB: openDb() }, id = await join(env, '하나');
  assert.equal((await mine(env, id)).photo, null);
  assert.equal((await call(photo, env, 'POST', { id, body: jpeg() })).status, 200);
  const first = await mine(env, id), seen = await call(photo, env, 'GET', { query: `?home=${first.public_id}` });
  assert.equal(seen.headers.get('Content-Type'), 'image/jpeg');
  assert.deepEqual(new Uint8Array(await seen.arrayBuffer()), jpeg());
  await call(photo, env, 'POST', { id, body: jpeg(0xe0, 9) });
  assert.notEqual((await mine(env, id)).photo, first.photo);
  await call(photo, env, 'POST', { id, query: '?remove' });
  assert.equal((await mine(env, id)).photo, null);
  assert.equal((await call(photo, env, 'GET', { query: `?home=${first.public_id}` })).status, 404);
});

test('사진이 아니거나, 위치 정보가 들었거나, 너무 크거나, 남의 요청이면 받지 않는다', async () => {
  const env = { DB: openDb() }, id = await join(env, '하나'), status = async (options) => (await call(photo, env, 'POST', options)).status;
  assert.equal(await status({ id, body: new TextEncoder().encode(`<svg onload="x">${' '.repeat(200)}</svg>`) }), 400);
  assert.equal(await status({ id, body: jpeg(0xe1) }), 400);
  assert.equal(await status({ id, body: jpeg(0xe0, 7, 200000) }), 413);
  assert.equal(await status({ id: 'nobody', body: jpeg() }), 401);
  assert.equal(await status({ body: jpeg() }), 401);
  assert.equal(await status({ id, body: jpeg(), origin: 'http://evil.test' }), 403);
  assert.equal((await mine(env, id)).photo, null);
});

test('신고한 사진만 관리자에게 보이고, 관리자는 그 사진만 지운다', async () => {
  const env = { DB: openDb(), ADMIN_KEY: 'k' }, a = await join(env, '하나'), b = await join(env, '둘');
  await call(photo, env, 'POST', { id: a, body: jpeg() }); await call(photo, env, 'POST', { id: b, body: jpeg() });
  const target = await mine(env, a);
  for (let i = 0; i < 3; i++) await call(photo, env, 'POST', { id: b, query: `?report=${target.public_id}` });
  const list = (await (await call(admin, env, 'GET', { key: 'k' })).json()).photos;
  assert.deepEqual(list.map((p) => [p.nick, p.reports]), [['하나', 1]]);
  assert.equal((await call(admin, env, 'POST', { body: { photo: target.photo } })).status, 401);
  await call(photo, env, 'POST', { id: a, body: jpeg(0xe0, 9) }); // 그사이 바꾼 사진에는 신고가 없고, 지워지지도 않는다
  const after = (await (await call(admin, env, 'POST', { key: 'k', body: { photo: target.photo } })).json()).photos;
  assert.deepEqual(after, []);
  assert.ok((await mine(env, a)).photo);
  await call(admin, env, 'POST', { key: 'k', body: { photo: (await mine(env, a)).photo } });
  assert.equal((await mine(env, a)).photo, null);
  assert.ok((await mine(env, b)).photo);
});
