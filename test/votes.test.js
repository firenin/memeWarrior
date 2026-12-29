import test from 'node:test';
import assert from 'node:assert/strict';
import { openDb } from '../dev-db.js';
import data from '../data/memes.json' with { type: 'json' };
import * as api from '../functions/api/game.js';
import { GAME } from '../game.js';
import { tally, hourOf, hourStart, tierHistory, withChanges } from '../core.js';

GAME.votes = true;
const send = async (env, method, id, body) => {
  const res = await (method === 'POST' ? api.onRequestPost : api.onRequestGet)({ env, request: new Request('http://game.test/api', { method, body: body && JSON.stringify(body), headers: { Origin: 'http://game.test', ...(id && { 'X-Player': id }) } }) });
  return { status: res.status, ...(await res.json()) };
};
const at = async (iso, run) => { const real = Date.now; Date.now = () => Date.parse(iso); try { return await run(); } finally { Date.now = real; } };
const card = data.cards.find((c) => c.rank === 'R');
const people = async (env, n) => { const ids = []; for (let i = 0; i < n; i++) ids.push((await send(env, 'POST', null, { nick: `u${i}` })).id); return ids; };

test('집계한 때를 한국 날짜와 시각으로 적는다', () => {
  const start = (iso) => Object.values(hourStart(hourOf(Date.parse(iso) / 1000))).join(' ');
  assert.deepEqual(['2027-01-04T00:00:00+09:00', '2027-01-04T15:59:59+09:00', '2027-01-04T23:59:59+09:00'].map(start), ['2027-01-04 0시', '2027-01-04 15시', '2027-01-04 23시']);
});

test('차이가 3표 이상일 때만 한 단계 바뀌고 등급이 비지 않는다', () => {
  const cards = [{ id: 'a', rank: 'N' }, { id: 'b', rank: 'N' }, { id: 'c', rank: 'SSR' }];
  const go = (id, up, down) => tally(cards, [{ card: id, up, down }]).map((c) => c.rank);
  assert.deepEqual([go('a', 3, 0), go('a', 4, 2), go('a', 0, 5), go('c', 9, 0), go('c', 0, 9), go('x', 9, 0)], [['R'], [], [], [], [], []]);
  assert.equal(tally(cards, [{ card: 'a', up: 3, down: 0 }, { card: 'b', up: 3, down: 0 }]).length, 1);
});

test('요청은 한 사람당 하나고 바꾸거나 거둘 수 있다', async () => {
  const env = { DB: openDb() }, [a, b] = await people(env, 2);
  const say = async (id, dir) => (await send(env, 'POST', id, { vote: card.id, dir })).votes[card.id];
  assert.deepEqual(await say(a, 1), { up: 1, down: 0, mine: 1 });
  assert.deepEqual(await say(a, 1), { up: 1, down: 0, mine: 1 });
  assert.deepEqual(await say(b, -1), { up: 1, down: 1, mine: -1 });
  assert.deepEqual(await say(a, -1), { up: 0, down: 2, mine: -1 });
  await say(a, 0);
  assert.equal(await say(b, 0), undefined);
  assert.equal((await send(env, 'POST', 'nobody', { vote: card.id, dir: 1 })).status, 401);
  assert.equal((await send(env, 'POST', a, { vote: 'nothing', dir: 1 })).status, 400);
  assert.equal((await send(env, 'POST', a, { vote: card.id, dir: 5 })).status, 400);
});

test('표는 시간이 지나도 쌓이고, 정각이 지나면 한 번만 등급과 기록, 뽑기에 반영된다', async () => {
  const env = { DB: openDb() }, other = data.cards.find((c) => c.rank === 'N').id;
  const ids = await at('2027-01-03T18:00:00+09:00', () => people(env, 4));
  const up = (iso, id, dir = 1, name = card.id) => at(iso, () => send(env, 'POST', id, { vote: name, dir }));
  await up('2027-01-03T18:10:00+09:00', ids[0]);
  await up('2027-01-03T18:10:00+09:00', ids[0], 1, other);
  await up('2027-01-03T20:30:00+09:00', ids[1]);
  assert.deepEqual((await up('2027-01-03T23:50:00+09:00', ids[2])).votes[card.id], { up: 3, down: 0, mine: 1 });
  await at('2027-01-03T23:59:59+09:00', async () => assert.deepEqual((await send(env, 'GET', ids[0])).ranks, []));
  await at('2027-01-04T00:00:01+09:00', async () => {
    const all = await Promise.all(ids.map((id) => send(env, 'GET', id)));
    for (const s of all) assert.deepEqual(s.ranks, [{ card: card.id, rank: 'SR', date: '2027-01-04', time: '0시', up: 3, down: 0 }]);
    assert.deepEqual((await send(env, 'GET', ids[0])).votes, { [other]: { up: 1, down: 0, mine: 1 } }); // 바뀌지 않은 카드의 표는 남는다
    const now = withChanges(data.cards, all[0].ranks).find((c) => c.id === card.id);
    assert.equal(now.rank, 'SR');
    assert.deepEqual(tierHistory(now).at(-1), { rank: 'SR', when: '2027년 1월', up: 3, down: 0 });
    const pool = withChanges(data.cards, all[0].ranks).filter((c) => c.rank === 'SR'), i = pool.findIndex((c) => c.id === card.id);
    const real = Math.random, rolls = [.9, (i + .5) / pool.length];
    Math.random = () => rolls.shift();
    try { assert.equal((await send(env, 'POST', ids[0])).card, card.id); } finally { Math.random = real; }
  });
  // 다시 세 표가 모이면 다음 정각에 또 바뀐다
  for (const id of ids) await up('2027-01-04T00:30:00+09:00', id, -1);
  await at('2027-01-04T05:00:00+09:00', async () => assert.deepEqual((await send(env, 'GET', ids[0])).ranks.map((r) => r.rank + r.time), ['SR0시', 'R5시']));
});

test('요청을 받지 않는 게임에서는 거절한다', async () => {
  const env = { DB: openDb() }, [a] = await people(env, 1);
  GAME.votes = false;
  try { assert.equal((await send(env, 'POST', a, { vote: card.id, dir: 1 })).status, 400); } finally { GAME.votes = true; }
});

test('방문자는 표시가 있을 때만 세고 한국 날짜로 오늘과 전체를 나눈다', async () => {
  const env = { DB: openDb() };
  const open = (iso, visit) => at(iso, async () => (await (await api.onRequestGet({ env, request: new Request('http://game.test/api', { headers: visit ? { 'X-Visit': '1' } : {} }) })).json()).visits);
  assert.deepEqual(await open('2027-01-03T23:59:00+09:00', false), { today: 0, total: 0 });
  await open('2027-01-03T23:59:00+09:00', true);
  assert.deepEqual(await open('2027-01-03T23:59:30+09:00', true), { today: 2, total: 2 });
  assert.deepEqual(await open('2027-01-04T00:00:00+09:00', true), { today: 1, total: 3 });
});
