// 전체 통계. 이름, IP, 기기 정보는 저장하지 않고 카드별 합계만 더한다.
import data from '../../data/memes.json';
import { parseReport, summarize } from '../../stats-core.js';

const ids = data.cards.map((c) => c.id);
const json = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

export async function onRequestGet({ env }) {
  const { results } = await env.DB.prepare('SELECT id, pulls, owners FROM stats').all();
  return json(summarize(results, ids));
}

export async function onRequestPost({ request, env }) {
  if (request.headers.get('Origin') !== new URL(request.url).origin) return json({ error: 'forbidden' }, 403);
  const text = await request.text();
  let rows = null;
  try { if (text.length < 2000) rows = parseReport(JSON.parse(text), ids); } catch { /* 아래에서 400 */ }
  if (!rows) return json({ error: 'bad request' }, 400);
  const add = env.DB.prepare('INSERT INTO stats (id, pulls, owners) VALUES (?, ?, ?) ON CONFLICT (id) DO UPDATE SET pulls = pulls + excluded.pulls, owners = owners + excluded.owners');
  const all = env.DB.prepare('SELECT id, pulls, owners FROM stats');
  const out = await env.DB.batch([...rows.map((r) => add.bind(r.id, r.pulls, r.owners)), all]);
  return json(summarize(out.at(-1).results, ids));
}
