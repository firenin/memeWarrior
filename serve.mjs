// 로컬 확인용 서버. 기록은 메모리에만 두므로 끄면 사라진다. 배포할 때는 필요 없다.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDb } from './dev-db.js';
import * as account from './functions/api/account.js';
import * as admin from './functions/api/admin.js';
import * as game from './functions/api/game.js';
import * as highlight from './functions/api/highlight.js';
import * as home from './functions/api/home.js';
import * as homeMusic from './functions/api/home-music.js';
import * as photo from './functions/api/photo.js';

const root = fileURLToPath(new URL('.', import.meta.url));
const port = Number(process.env.PORT) || 5173;
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.mp3': 'audio/mpeg' };

const env = { DB: openDb(), ADMIN_KEY: process.env.ADMIN_KEY ?? 'local-admin', MAIL_SECRET: 'local' };
// 이 컴퓨터에서는 메일을 보내지 않고 모아 두었다가 /dev/mail에서 보여 준다
const box = [];
env.sendMail = async ({ to, subject, text }) => { box.unshift(`받는 사람: ${to}\n제목: ${subject}\n\n${text}`); box.length = Math.min(box.length, 20); };

async function serveApi(api, req, res) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const request = new Request(`http://${req.headers.host}${req.url}`, { method: req.method, headers: req.headers, body: chunks.length ? Buffer.concat(chunks) : undefined });
  const response = await (req.method === 'POST' ? api.onRequestPost : api.onRequestGet)({ request, env });
  res.writeHead(response.status, Object.fromEntries(response.headers)).end(Buffer.from(await response.arrayBuffer()));
}

createServer(async (req, res) => {
  try {
    if (new URL(req.url, 'http://local').pathname === '/api/home-music') return await serveApi(homeMusic, req, res);
    if (new URL(req.url, 'http://local').pathname === '/api/home') return await serveApi(home, req, res);
    if (new URL(req.url, 'http://local').pathname === '/api/photo') return await serveApi(photo, req, res);
    if (req.url === '/api/account') return await serveApi(account, req, res);
    if (req.url === '/dev/mail') return res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', Refresh: '3' }).end(box.join('\n────────────\n\n') || '아직 보낸 메일이 없어요.');
    if (req.url === '/api/highlight') return await serveApi(highlight, req, res);
    if (req.url === '/api/game') {
      if (!process.env.REAL_TICKETS) await env.DB.prepare('UPDATE players SET tickets = 999').run(); // 이 컴퓨터에서는 뽑기권이 떨어지지 않는다. REAL_TICKETS=1로 켜면 실제처럼 줄어든다
      return await serveApi(game, req, res);
    }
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
