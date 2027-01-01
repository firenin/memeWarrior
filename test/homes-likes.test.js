import test from 'node:test';
import assert from 'node:assert/strict';
import { openDb } from '../dev-db.js';
import * as home from '../functions/api/home.js';
import * as game from '../functions/api/game.js';
import { GAME } from '../game.js';
import { GAME as SONG } from '../games/song/game.js';
import data from '../data/memes.json' with { type: 'json' };

GAME.moods = SONG.moods;
GAME.votes = true;
const send = async (api, env, method, { id, body, query = '', origin = 'http://game.test' } = {}) => {
  const request = new Request(`http://game.test/api${query}`, { method, headers: { Origin: origin, ...(id && { 'X-Player': id }) }, ...(body && { body: JSON.stringify(body) }) });
  const response = await api[method === 'GET' ? 'onRequestGet' : 'onRequestPost']({ request, env });
  return { status: response.status, ...await response.json() };
};
const setup = () => ({ DB: openDb() });
const join = async (env, nick) => (await send(game, env, 'POST', { body: { nick } })).id;
const grant = async (env, id) => { for (const { items } of Object.values(SONG.moods.goods.KINDS)) for (const item of items) await env.DB.prepare('INSERT INTO goods (player, item, token) VALUES (?, ?, ?)').bind(id, item, 'test').run(); };
const profile = { title: '나의 음악방', subtitle: '놀다 가세요', intro: '추억 한 곡\n같이 들어요', sign: '어서 와요', cover: 1, note: '우리들의\n여름', mood: '맑음', accent: '#aa55cc' };
const decor = { ...SONG.moods.decor.EMPTY, name: '내 방', wall: 3, items: [['sofa', 40, 60, 0], ['poster', 50, 40, 1]] }, minimi = SONG.moods.minimi.BOSS;
const settings = { profile, decor, minimi };

test('기존 유저에게 홈을 만들고 설정을 저장·복원한다. 공개 응답에 인증 값은 없다', async () => {
  const env = setup(), id = await join(env, 'owner');
  const first = (await send(home, env, 'GET', { id })).home;
  assert.ok(first.mine && first.public_id !== id);
  await grant(env, id);
  const saved = await send(home, env, 'POST', { id, body: settings });
  assert.equal(saved.status, 200);
  assert.equal(saved.home.title, profile.title);
  assert.equal(saved.home.intro, profile.intro);
  assert.equal(saved.home.subtitle, profile.subtitle);
  assert.deepEqual([first.title, first.subtitle, first.intro, first.sign, first.cover, first.note, first.mood], ['', '', '', '', 0, '', '']);
  assert.deepEqual(first.decor, SONG.moods.decor.EMPTY);
  assert.deepEqual(first.minimi, SONG.moods.minimi.EMPTY);
  assert.deepEqual([saved.home.decor, saved.home.minimi], [decor, minimi]);
  assert.deepEqual([saved.home.note, saved.home.mood], [profile.note, profile.mood]);
  // 하나만 저장하면 나머지는 그대로다
  const next = (await send(home, env, 'POST', { id, body: { minimi: { ...minimi, hat: 'none' } } })).home;
  assert.deepEqual([next.minimi.hat, next.decor, next.title], ['none', decor, profile.title]);
  assert.equal((await send(home, env, 'GET', { id })).home.public_id, first.public_id);
  const guest = await send(home, env, 'GET', { query: `?home=${first.public_id}` });
  assert.equal(guest.home.mine, false);
  assert.ok(!JSON.stringify(guest).includes(id));
  assert.equal((await send(home, env, 'GET', { query: '?nick=OWNER' })).home.public_id, first.public_id);
});

test('다른 사람의 공개 ID를 보내도 그 사람의 홈이나 콜렉션은 바뀌지 않는다', async () => {
  const env = setup(), a = await join(env, 'a'), b = await join(env, 'b');
  await grant(env, a);
  const original = (await send(home, env, 'POST', { id: a, body: settings })).home;
  const attempt = await send(home, env, 'POST', { id: b, body: { profile: { ...profile, title: '다른 제목' }, player: a, public_id: original.public_id } });
  assert.equal(attempt.status, 200);
  assert.notEqual(attempt.home.public_id, original.public_id);
  assert.equal((await send(home, env, 'GET', { id: a })).home.title, profile.title);
  assert.equal((await send(home, env, 'POST', { id: 'missing', body: settings })).status, 401);
  assert.equal((await send(home, env, 'POST', { id: a, body: settings, origin: 'http://other.test' })).status, 403);
  await send(game, env, 'POST', { id: b });
  assert.deepEqual((await send(home, env, 'GET', { id: a })).home.owned, {});
  assert.equal(Object.keys((await send(home, env, 'GET', { id: b })).home.owned).length, 1);
});

test('미니홈피 입력 크기·선택지를 검사하고 개인 방문 수는 서로 섞지 않는다', async () => {
  const env = setup(), a = await join(env, 'a'), b = await join(env, 'b');
  const bad = [
    {}, { decor: null }, { minimi: null }, { profile: null }, { minimi: { ...minimi, hat: 'nope' } }, { minimi: { ...minimi, hair: 1 } }, { minimi: { ...minimi, hairColor: 99 } }, { minimi: { ...minimi, dance: 'rest' } },
    ...[{ title: '가'.repeat(31) }, { intro: '<script>' }, { cover: 999 }, { accent: 'red' }, { note: '가'.repeat(25) }].map((v) => ({ profile: { ...profile, ...v } })),
    ...[{ wall: 99 }, { name: '<b>' }, { me: [999, 5] }, { items: [['throne', 40, 40, 0]] }, { items: [['sofa', 0, 0, 0]] }, { items: [['sofa', 40, 60, 2]] }, { items: [['__proto__', 40, 60, 0]] }, { items: Array(81).fill(['cat', 40, 40, 0]) }].map((v) => ({ decor: { ...decor, ...v } })),
  ];
  for (const body of bad) assert.equal((await send(home, env, 'POST', { id: a, body })).status, 400, JSON.stringify(body).slice(0, 80));
  const first = (await send(home, env, 'GET', { id: a })).home;
  assert.deepEqual((await send(home, env, 'POST', { id: a, body: { visit: first.public_id } })).home.visits, { today: 0, total: 0 });
  assert.deepEqual((await send(home, env, 'POST', { id: b, body: { visit: first.public_id } })).home.visits, { today: 1, total: 1 });
  assert.deepEqual((await send(home, env, 'GET', { id: b })).home.visits, { today: 0, total: 0 });
  assert.equal((await send(home, env, 'GET', { query: '?home=missing' })).status, 404);
  assert.equal((await send(home, env, 'GET')).status, 401);
});

test('좋아요는 중복되지 않고 투표와 독립적으로 남으며 본인 것만 취소한다', async () => {
  const env = setup(), a = await join(env, 'a'), b = await join(env, 'b'), card = data.cards[0].id;
  const like = (id, liked = true) => send(game, env, 'POST', { id, body: { like: card, liked } });
  assert.deepEqual((await like(a)).likes[card], { count: 1, mine: true });
  assert.deepEqual((await like(a)).likes[card], { count: 1, mine: true });
  assert.deepEqual((await like(b)).likes[card], { count: 2, mine: true });
  await send(game, env, 'POST', { id: a, body: { vote: card, dir: 1 } });
  const state = await send(game, env, 'GET', { id: a });
  assert.deepEqual(state.likes[card], { count: 2, mine: true });
  assert.equal(state.votes[card].mine, 1);
  assert.deepEqual((await like(a, false)).likes[card], { count: 1, mine: false });
  assert.equal((await like('missing')).status, 401);
  assert.equal((await send(game, env, 'POST', { id: a, body: { like: 'missing', liked: true } })).status, 400);
});

test('친구가 되어야 캐릭터를 두고 올 수 있고, 방 주인은 자리·숨기기만 정한다', async () => {
  const env = setup(), [host, a, b] = [await join(env, 'host'), await join(env, 'gua'), await join(env, 'gub')], post = (id, body) => send(home, env, 'POST', { id, body }), see = async (id) => (await send(home, env, 'GET', { id, query: `?home=${at}` })).home;
  const pub = async (id) => (await send(home, env, 'GET', { id })).home.public_id, at = await pub(host), pa = await pub(a), pb = await pub(b);
  assert.equal((await post(a, { leave: at })).status, 403);
  assert.deepEqual((await post(a, { friend: at })).home.friends, [{ home: at, nick: 'host', state: 'asked' }]);
  assert.equal((await post(a, { leave: at })).status, 403); // 신청만으로는 안 된다
  assert.deepEqual((await see(host)).friends, [{ home: pa, nick: 'gua', state: 'asking' }]);
  assert.deepEqual((await see(b)).friends, []); // 남의 친구 관계는 보이지 않는다
  assert.equal((await post(host, { friend: pa })).home.friends[0].state, 'friend');
  await post(host, { friend: pb }); await post(b, { friend: at });
  await post(a, { leave: at }); await post(a, { leave: at });
  const both = (await post(b, { leave: at })).home;
  assert.deepEqual(both.guests.map((g) => [g.nick, g.mine, g.at, g.dance, g.hidden]), [['gua', false, null, '', false], ['gub', true, null, '', false]]);
  assert.ok(![host, a, b].some((secret) => JSON.stringify(both).includes(secret)));
  // 모습은 그 사람의 지금 캐릭터를 따른다
  await grant(env, a); await post(a, { minimi });
  assert.deepEqual((await see(host)).guests[0].minimi, minimi);
  const put = { home: pa, at: [30, 90], hidden: false };
  assert.equal((await post(host, { guests: [{ ...put, dance: 'horse' }] })).status, 400); // 주인이 가진 춤만
  await grant(env, host);
  assert.equal((await post(host, { guests: [{ ...put, minimi: { hat: 'none' } }] })).status, 400);
  await post(a, { leave: at, guest: { dance: 'horse', card: '', start: 0 } });
  const set = (await post(host, { guests: [put] })).home.guests[0];
  assert.deepEqual([set.at, set.dance, set.minimi], [[30, 90], 'horse', minimi]); // 옷은 바뀌지 않는다
  for (const bad of [{ at: [999, 1] }, { at: [1.5, 20] }, { dance: 'nope' }, { hidden: 1 }]) assert.equal((await post(host, { guests: [{ ...put, ...bad }] })).status, 400);
  await post(b, { guests: [{ ...put, at: [60, 60] }] });
  assert.deepEqual((await see(host)).guests[0].at, [30, 90]); // 손님은 남의 방을 바꾸지 못한다
  await post(host, { guests: [{ ...put, hidden: true }] });
  assert.deepEqual([(await see(host)).guests.length, (await see(a)).guests.length, (await see(b)).guests.length], [2, 2, 1]); // 숨긴 캐릭터는 방 주인과 그 사람만 안다
  assert.equal((await post(b, { take: at })).home.guests.length, 0);
  await post(host, { unfriend: pa });
  assert.deepEqual([(await see(host)).guests.length, (await see(a)).friends.length], [0, 0]); // 친구를 끊으면 돌아온다
  assert.deepEqual([(await post(host, { friend: at })).status, (await post('nobody', { friend: at })).status, (await post(a, { friend: 'none' })).status, (await post(a, { leave: 3 })).status], [400, 401, 404, 400]);
  await post(b, { leave: at });
  assert.equal((await send(game, env, 'POST', { id: b, body: { restart: 'fresh' } })).status, 200);
  assert.deepEqual([(await see(host)).guests.length, (await see(host)).friends.length], [0, 0]); // 새로 시작하면 관계도 처음으로 돌아간다
});

test('솔메이트의 설정은 방문자 소유 곡과 춤만 허용하며 하이라이트에는 쓰지 않는다', async () => {
  const env = setup(), host = await join(env, 'host2'), guest = await join(env, 'guest2');
  const get = async (id) => (await send(home, env, 'GET', { id })).home;
  const target = (await get(host)).public_id, guestHome = (await get(guest)).public_id;
  const post = (id, body) => send(home, env, 'POST', { id, body });
  await post(guest, { friend: target }); await post(host, { friend: guestHome });
  const card = data.cards[0].id;
  await env.DB.prepare('INSERT INTO owned (player, card, count) VALUES (?, ?, 1)').bind(guest, card).run();
  const setting = { dance: '', card, start: 72 };
  const saved = await post(guest, { leave: target, guest: setting });
  assert.equal(saved.status, 200); assert.equal(saved.home.guests[0].start, 72); assert.equal(saved.home.guests[0].card, card);
  for (const start of [-1, 7201, 1.5, '72']) assert.equal((await post(guest, { leave: target, guest: { ...setting, start } })).status, 400);
  assert.equal((await post(guest, { leave: target, guest: { ...setting, card: data.cards[1].id } })).status, 403);
  assert.equal((await post(host, { guests: [{ home: guestHome, at: null, hidden: false, card, start: 12 }] })).status, 400);
  const highlight = await env.DB.prepare('SELECT COUNT(*) AS n FROM highlights').first(); assert.equal(highlight.n, 0);
  await post(guest, { leave: target, guest: { ...setting, start: 0 } });
  assert.equal((await get(host)).guests.length, 1); assert.equal((await get(host)).guests[0].start, 0);
});
