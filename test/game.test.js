import test from 'node:test';
import assert from 'node:assert/strict';
import { openDb } from '../dev-db.js';
import { onRequestGet, onRequestPost } from '../functions/api/game.js';

const URL_ = 'http://game.test/api/game';
const post = async (env, { id, body = '', origin = 'http://game.test' } = {}) => {
  const res = await onRequestPost({ env, request: new Request(URL_, { method: 'POST', body, headers: { Origin: origin, ...(id && { 'X-Player': id }) } }) });
  return { status: res.status, ...(await res.json()) };
};
const get = async (env, id) => (await onRequestGet({ env, request: new Request(URL_, { headers: id ? { 'X-Player': id } : {} }) })).json();
const join = (env, nick) => post(env, { body: JSON.stringify({ nick }) });
// 정해진 난수로 뽑는다: 0이면 첫 N 카드, 0.99면 마지막 SSR 카드
const withRandom = async (value, run) => {
  const original = Math.random;
  Math.random = () => value;
  try { return await run(); } finally { Math.random = original; }
};

test('닉네임은 겹칠 수 없고 잘못된 닉네임은 거절한다', async () => {
  const env = { DB: openDb() };
  assert.equal((await join(env, ' a ')).nick, 'a');
  assert.equal((await join(env, 'A')).status, 409);
  for (const nick of ['', '열한글자가넘는닉네임이다', '<b>', 'a b', 'a_b', '별★', '😀', '시발', 's3x', 3, null]) assert.equal((await join(env, nick)).status, 400, String(nick));
  assert.equal((await post(env, { body: '{' })).status, 400);
  assert.equal((await post(env, { body: '{"nick":"b"}', origin: 'http://evil.test' })).status, 403);
  assert.equal((await get(env)).players, 1);
});

test('처음 뽑은 사람이 최초로 남고 콜렉션은 사람마다 따로다', async () => {
  const env = { DB: openDb() };
  const a = await join(env, 'a'), b = await join(env, 'b');
  const [a1, a2, b1] = await withRandom(0, async () => [await post(env, { id: a.id }), await post(env, { id: a.id }), await post(env, { id: b.id })]);
  assert.deepEqual([a1.isFirst, a1.isNew, a2.isFirst, a2.isNew, b1.isFirst, b1.isNew], [true, true, false, false, false, true]);
  assert.deepEqual(b1.cards, [{ id: a1.card, pulls: 3, owners: 2, first: 'a' }]);
  assert.deepEqual([(await get(env, a.id)).owned, (await get(env, b.id)).owned, (await get(env)).owned], [{ [a1.card]: 2 }, { [a1.card]: 1 }, {}]);
});

test('SSR만 모두에게 알린다', async () => {
  const env = { DB: openDb() };
  const a = await join(env, 'a');
  await withRandom(0, () => post(env, { id: a.id }));
  assert.deepEqual((await get(env)).feed, []);
  const { card } = await withRandom(0.99, () => post(env, { id: a.id }));
  assert.deepEqual((await get(env)).feed, [{ n: 1, nick: 'a', card }]);
});

test('등록하지 않은 사람은 뽑을 수 없고 비밀 값은 남에게 보이지 않는다', async () => {
  const env = { DB: openDb() };
  assert.equal((await post(env, { id: 'nobody' })).status, 401);
  const a = await join(env, 'a');
  await post(env, { id: a.id });
  assert.ok(!JSON.stringify(await get(env)).includes(a.id));
});

test('접속자는 최근에 들어온 순서로 보이고 나가면 빠진다', async () => {
  const env = { DB: openDb() }, realNow = Date.now;
  let now = 1_800_000_000_000;
  Date.now = () => now;
  try {
    const a = await join(env, 'a');
    now += 5000;
    const b = await join(env, 'b');
    assert.deepEqual(b.online, ['b', 'a']);
    now += 40000;
    assert.deepEqual((await get(env, a.id)).online, ['b', 'a']); // 계속 있던 사람은 순서가 그대로다
    now += 70000;
    assert.deepEqual((await get(env, a.id)).online, ['a']); // b는 110초 동안 소식이 없다
    now += 1000;
    assert.deepEqual((await get(env, b.id)).online, ['b', 'a']); // 다시 들어오면 맨 위
    assert.deepEqual((await get(env)).online, ['b', 'a']); // 구경만 하는 사람은 세지 않는다
  } finally { Date.now = realNow; }
});
