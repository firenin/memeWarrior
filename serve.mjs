// 로컬 확인용 서버. 기록은 메모리에만 두므로 끄면 사라진다. 배포할 때는 필요 없다.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDb } from './dev-db.js';
import * as admin from './functions/api/admin.js';
import * as game from './functions/api/game.js';

const root = fileURLToPath(new URL('.', import.meta.url));
const port = Number(process.env.PORT) || 5173;
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.mp3': 'audio/mpeg' };

const env = { DB: openDb(), ADMIN_KEY: process.env.ADMIN_KEY ?? 'local-admin' };

async function serveApi(api, req, res) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const request = new Request(`http://${req.headers.host}${req.url}`, { method: req.method, headers: req.headers, body: chunks.length ? Buffer.concat(chunks) : undefined });
  const response = await (req.method === 'POST' ? api.onRequestPost : api.onRequestGet)({ request, env });
  res.writeHead(response.status, Object.fromEntries(response.headers)).end(await response.text());
}

createServer(async (req, res) => {
  try {
    if (req.url === '/api/game') return await serveApi(game, req, res);
    if (req.url === '/api/admin') return await serveApi(admin, req, res);
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const file = normalize(join(root, path === '/' ? 'index.html' : path === '/admin' ? 'admin.html' : path));
    const type = types[extname(file)];
    if (!file.startsWith(root) || file.includes(`${sep}.`) || !type) throw new Error('not found');
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': type.startsWith('image/') ? type : `${type}; charset=utf-8`, 'Cache-Control': 'no-cache' }).end(body);
  } catch {
    res.writeHead(404).end('Not found');
  }
}).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}`));
