import test from 'node:test';
import assert from 'node:assert/strict';
import { openDb } from '../dev-db.js';
import { GAME } from '../game.js';
import { GAME as SONG } from '../games/song/game.js';
import data from '../data/memes.json' with { type: 'json' };
import * as game from '../functions/api/game.js';
import * as home from '../functions/api/home.js';
import * as music from '../functions/api/home-music.js';

GAME.moods = SONG.moods;
const card = data.cards[0].id, hiddenCard = data.cards[1].id;
const send = async (api, env, method, { id, body, query = '', origin = 'https://local.test' } = {}) => {
  const request = new Request(`https://local.test/api${query}`, { method, headers: { Origin: origin, ...(id && { 'X-Player': id }) }, ...(body && { body: JSON.stringify(body) }) });
  const response = await api[method === 'GET' ? 'onRequestGet' : 'onRequestPost']({ request, env });
  return { status: response.status, ...await response.json() };
};
async function setup() {
  const env = { DB: openDb() }, members = [];
  for (const nick of ['주인', '방문자', '다른사람']) {
    const id = (await send(game, env, 'POST', { body: { nick } })).id;
    const view = (await send(home, env, 'GET', { id })).home;
    members.push({ id, home: view.public_id });
  }
  await env.DB.prepare('INSERT INTO cards (id, pulls, owners, first_nick) VALUES (?, 1, 1, ?)').bind(card, '주인').run();
  return { env, owner: members[0], guest: members[1], other: members[2] };
}

test('대표곡·추억을 저장하고 공개 홈과 파도타기에 공개 ID만 보낸다', async () => {
  const { env, owner, guest } = await setup();
  const saved = await send(home, env, 'POST', { id: owner.id, body: { public_id: guest.home, music: { card, memory: '수학여행 버스에서\n다 같이 듣던 노래' } } });
  assert.equal(saved.status, 200); assert.equal(saved.home.public_id, owner.home);
  assert.equal(saved.home.music.card, card);
  assert.equal((await send(home, env, 'GET', { query: `?home=${owner.home}` })).home.music.memory, saved.home.music.memory);
  const discover = await send(music, env, 'GET', { id: guest.id, query: '?discover=1' });
  assert.deepEqual(discover.homes.map((entry) => entry.public_id), [owner.home]);
  assert.ok(!JSON.stringify(discover).includes(owner.id));
  assert.deepEqual((await send(music, env, 'GET', { id: owner.id, query: '?discover=1' })).homes, []);
  assert.equal((await send(home, env, 'POST', { id: guest.id, body: { music: { card: hiddenCard, memory: '숨겨진 곡' } } })).status, 400);
  const removed = await send(home, env, 'POST', { id: owner.id, body: { music: { card: '', memory: '' } } });
  assert.equal(removed.home.music.card, '');
});

test('노래와 한마디를 남긴 사람의 홈에 원래 수신자만 답곡을 연결한다', async () => {
  const { env, owner, guest, other } = await setup();
  assert.equal((await send(music, env, 'POST', { id: guest.id, body: { note: { home: owner.home, card, message: '너도 이 노래 기억나?' } } })).status, 200);
  const publicHome = (await send(home, env, 'GET', { query: `?home=${owner.home}` })).home;
  const received = (await send(home, env, 'GET', { id: owner.id })).home.notes.items[0];
  assert.equal(received.author_home, guest.home); assert.equal(received.can_reply, true);
  assert.equal(publicHome.notes.items[0].can_reply, false);
  assert.ok(![owner.id, guest.id].some((key) => JSON.stringify(publicHome).includes(key)));
  const answer = { home: guest.home, card, message: '이 곡도 들어봐', replyTo: received.n };
  assert.equal((await send(music, env, 'POST', { id: other.id, body: { note: answer } })).status, 400);
  assert.equal((await send(music, env, 'POST', { id: owner.id, body: { note: { ...answer, home: other.home } } })).status, 400);
  assert.equal((await send(music, env, 'POST', { id: owner.id, body: { note: answer } })).status, 200);
  const reply = (await send(home, env, 'GET', { id: guest.id })).home.notes.items[0];
  assert.equal(reply.reply_to, received.n); assert.equal(reply.author_home, owner.home);
  assert.equal((await send(music, env, 'POST', { id: other.id, body: { remove: received.n } })).status, 403);
  assert.equal((await send(music, env, 'POST', { id: owner.id, body: { remove: received.n } })).status, 200);
  assert.equal((await send(home, env, 'GET', { id: guest.id })).home.notes.items[0].reply_to, null);
});

test('자기 글 삭제, 인증·출처·형식 검사와 무관한 프로필 값 보존', async () => {
  const { env, owner, guest } = await setup(), note = { home: owner.home, card: '', message: '놀러 왔다 감' };
  assert.equal((await send(music, env, 'POST', { body: { note } })).status, 401);
  assert.equal((await send(music, env, 'POST', { id: 'missing', body: { note } })).status, 401);
  assert.equal((await send(music, env, 'POST', { id: guest.id, body: { note }, origin: 'https://other.test' })).status, 403);
  for (const patch of [{ card: 'missing' }, { message: '가'.repeat(101) }, { card: '', message: ' ' }, { message: '<script>' }, { replyTo: -1 }]) {
    assert.equal((await send(music, env, 'POST', { id: guest.id, body: { note: { ...note, ...patch } } })).status, 400);
  }
  await send(music, env, 'POST', { id: guest.id, body: { note } });
  const ownNote = (await send(home, env, 'GET', { id: guest.id, query: `?home=${owner.home}` })).home.notes.items[0];
  assert.ok(ownNote.mine && ownNote.can_remove && !ownNote.can_reply);
  assert.equal((await send(music, env, 'POST', { id: guest.id, body: { remove: ownNote.n } })).status, 200);
  await send(home, env, 'POST', { id: owner.id, body: { music: { card, memory: '기억' } } });
  const change = await send(home, env, 'POST', { id: owner.id, body: { minimi: SONG.moods.minimi.EMPTY } });
  assert.equal(change.home.music.memory, '기억');
});

test('음악 방명록과 파도타기는 같은 시각의 항목도 빠짐없이 페이지로 읽는다', async () => {
  const { env, owner, guest } = await setup();
  for (let i = 0; i < 15; i++) await send(music, env, 'POST', { id: guest.id, body: { note: { home: owner.home, card: '', message: `글 ${i}` } } });
  const first = (await send(home, env, 'GET', { id: owner.id })).home.notes;
  const next = (await send(music, env, 'GET', { query: `?home=${owner.home}&before=${first.next}` })).notes;
  assert.equal(first.items.length + next.items.length, 15);
  assert.equal(new Set([...first.items, ...next.items].map((row) => row.n)).size, 15);
  assert.equal(next.next, null);
  for (let i = 0; i < 15; i++) {
    const id = (await send(game, env, 'POST', { body: { nick: `이웃${i}` } })).id;
    await send(home, env, 'POST', { id, body: { music: { card, memory: '같은 노래 다른 추억' } } });
  }
  const a = await send(music, env, 'GET', { id: owner.id, query: '?discover=1' });
  const b = await send(music, env, 'GET', { id: owner.id, query: `?discover=1&before=${a.next.before}&after=${a.next.after}` });
  assert.equal(new Set([...a.homes, ...b.homes].map((row) => row.public_id)).size, 15);
});

test('꺼진 게임에는 음악 홈 API가 없고 새로 시작한 사용자의 음악 흔적은 지워진다', async () => {
  const { env, owner, guest } = await setup();
  await send(home, env, 'POST', { id: owner.id, body: { music: { card, memory: '추억' } } });
  await send(music, env, 'POST', { id: guest.id, body: { note: { home: owner.home, card, message: '추천' } } });
  assert.equal((await send(game, env, 'POST', { id: owner.id, body: { restart: '새이름' } })).status, 200);
  const changed = (await send(home, env, 'GET', { id: owner.id })).home;
  assert.equal(changed.music.card, ''); assert.equal(changed.notes.items.length, 0);
  const old = GAME.moods;
  try { GAME.moods = null; assert.equal((await send(music, env, 'GET', { query: '?discover=1' })).status, 404); }
  finally { GAME.moods = old; }
});

test('대표곡 인원은 현재 지정한 사용자 수이며 반복 저장·노래 추천은 중복 집계하지 않는다', async () => {
  const { env, owner, guest, other } = await setup();
  const pick = (id, choice = card) => send(home, env, 'POST', { id, body: { music: { card: choice, memory: choice ? '추억' : '' } } });
  const counts = async () => Object.fromEntries((await send(game, env, 'GET')).cards.map((entry) => [entry.id, entry.featured]));
  assert.equal((await counts())[card], 0);
  const first = await pick(owner.id); assert.equal(first.home.music.featured, 1);
  for (let i = 0; i < 3; i++) await pick(owner.id);
  assert.equal((await counts())[card], 1);
  const two = await pick(guest.id); assert.equal(two.home.music.featured, 2);
  assert.equal(two.home.musicCounts[card], 2);
  const discover = await send(music, env, 'GET', { id: owner.id, query: '?discover=1' });
  assert.equal(discover.homes[0].featured, 2); // 목록에서 제외된 내 선택도 인원에는 포함한다.
  await send(music, env, 'POST', { id: other.id, body: { note: { home: owner.home, card, message: '추천은 대표곡 선택과 다르다' } } });
  assert.equal((await counts())[card], 2);
  await env.DB.prepare('INSERT INTO cards (id, pulls, owners, first_nick) VALUES (?, 1, 1, ?)').bind(hiddenCard, '주인').run();
  const switched = await pick(owner.id, hiddenCard);
  assert.equal(switched.home.musicCounts[card], 1); assert.equal(switched.home.music.featured, 1);
  const now = await counts(); assert.equal(now[card], 1); assert.equal(now[hiddenCard], 1);
  await pick(guest.id, ''); assert.equal((await counts())[card], 0);
  const read = (await send(home, env, 'GET', { query: `?home=${owner.home}` })).home;
  assert.equal(read.music.featured, 1);
  await send(game, env, 'POST', { id: owner.id, body: { restart: '새닉네임' } });
  assert.equal((await counts())[hiddenCard], 0);
});
