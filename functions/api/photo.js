// 프로필 사진: 올리기, 보기, 빼기, 신고
import { GAME } from '../../game.js';

const LIMIT = 150000; // 바이트. 브라우저가 이보다 작게 줄여서 보낸다
const json = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

// JPEG인지 앞에서부터 훑어 확인한다. 찍은 위치가 들어 있을 수 있는 EXIF(APP1)가 있으면 받지 않는다
export function cleanJpeg(b) {
  if (b.length < 100 || b[0] !== 0xff || b[1] !== 0xd8 || b.at(-2) !== 0xff || b.at(-1) !== 0xd9) return false;
  for (let i = 2; i + 4 < b.length;) {
    if (b[i] !== 0xff || b[i + 1] === 0xe1) return false;
    if (b[i + 1] === 0xda) return true; // 여기부터 그림이다
    const size = b[i + 2] * 256 + b[i + 3];
    if (size < 2) return false;
    i += 2 + size;
  }
  return false;
}

export async function onRequestGet({ request, env }) {
  const home = new URL(request.url).searchParams.get('home');
  const row = GAME.moods && home && await env.DB.prepare('SELECT f.data FROM photos f JOIN homes h ON h.player = f.player WHERE h.public_id = ?').bind(home).first();
  if (!row) return json({ error: 'not found' }, 404);
  return new Response(new Uint8Array(row.data), { headers: { 'Content-Type': 'image/jpeg', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'", 'Cache-Control': 'private, max-age=600' } });
}

export async function onRequestPost({ request, env }) {
  if (!GAME.moods) return json({ error: 'not found' }, 404);
  const url = new URL(request.url), id = request.headers.get('X-Player'), db = env.DB;
  if (request.headers.get('Origin') !== url.origin) return json({ error: 'forbidden' }, 403);
  if (!id || !await db.prepare('SELECT id FROM players WHERE id = ?').bind(id).first()) return json({ error: 'unknown player' }, 401);
  if (url.searchParams.has('report')) {
    // 지금 보이는 그 사진에만 신고가 붙는다. 여러 번 눌러도 한 번이다
    const { meta } = await db.prepare('INSERT OR IGNORE INTO photo_reports (version, player) SELECT f.version, ?2 FROM photos f JOIN homes h ON h.player = f.player WHERE h.public_id = ?1').bind(url.searchParams.get('report'), id).run();
    return json({ ok: true, added: meta.changes });
  }
  // 고치는 사진은 인증 헤더로만 정한다
  if (url.searchParams.has('remove')) {
    await db.prepare('DELETE FROM photos WHERE player = ?').bind(id).run();
    return json({ ok: true });
  }
  if (Number(request.headers.get('Content-Length')) > LIMIT) return json({ error: 'too big' }, 413);
  const data = new Uint8Array(await request.arrayBuffer());
  if (data.length > LIMIT) return json({ error: 'too big' }, 413);
  if (!cleanJpeg(data)) return json({ error: 'format' }, 400);
  const version = crypto.randomUUID();
  await db.prepare('INSERT OR IGNORE INTO homes (player, public_id) VALUES (?, ?)').bind(id, crypto.randomUUID()).run(); // 사진은 홈의 공개 주소로 보인다
  await db.prepare('INSERT INTO photos (player, version, data, at) VALUES (?1, ?2, ?3, unixepoch()) ON CONFLICT (player) DO UPDATE SET version = ?2, data = ?3, at = unixepoch()').bind(id, version, data).run();
  return json({ ok: true, photo: version });
}
