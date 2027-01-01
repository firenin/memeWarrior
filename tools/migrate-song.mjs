// 운영 데이터는 출력·업로드하지 않는다. Cloudflare에 보관된 복구 지점을 먼저 확인한다.
import { readFileSync, readdirSync, appendFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

export function pendingMigrations(files, applied, allowed) {
  const pending = files.filter((name) => name.endsWith('.sql') && !applied.has(name)).sort();
  if (pending.some((name) => !allowed.includes(name))) throw new Error('이번 배포 범위 밖의 미적용 마이그레이션이 있습니다. DB를 변경하지 않았습니다.');
  return pending;
}

export async function migrate({ token, account, database, files, allowed, request = fetch, apply, record }) {
  if (!token || !/^[a-f0-9]{32}$/i.test(account ?? '') || !/^[a-f0-9-]{36}$/i.test(database ?? '')) throw new Error('Cloudflare 설정을 확인해 주세요.');
  const base = `https://api.cloudflare.com/client/v4/accounts/${account}/d1/database/${database}`;
  async function api(path, sql) {
    const response = await request(base + path, { method: sql ? 'POST' : 'GET', headers: { Authorization: `Bearer ${token}`, ...(sql && { 'Content-Type': 'application/json' }) }, ...(sql && { body: JSON.stringify({ sql }) }), signal: AbortSignal.timeout(30000) });
    const body = await response.json();
    if (!response.ok || body.success !== true) throw new Error(`D1 확인 실패 (HTTP ${response.status}). 운영 데이터는 출력하지 않았습니다.`);
    return body.result;
  }
  const result = await api('/query', 'SELECT name FROM d1_migrations ORDER BY id');
  if (!Array.isArray(result) || !Array.isArray(result[0]?.results)) throw new Error('마이그레이션 목록 형식을 확인할 수 없습니다.');
  const pending = pendingMigrations(files, new Set(result[0].results.map((r) => r.name)), allowed);
  if (!pending.length) { record('추가로 적용할 DB 변경이 없습니다.\n'); return; }
  const recovery = await api('/time_travel/bookmark');
  if (typeof recovery?.bookmark !== 'string' || !/^[\da-f-]+$/i.test(recovery.bookmark)) throw new Error('DB 복구 지점을 확인하지 못했습니다. DB를 변경하지 않았습니다.');
  record(`DB 변경 전 Time Travel 복구 지점: ${recovery.bookmark}\n확인 시각(UTC): ${new Date().toISOString()}\n적용할 변경: ${pending.join(', ')}\n`);
  await apply();
  record('이번 배포의 마이그레이션 적용이 완료됐습니다.\n');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const config = readFileSync('games/song/wrangler.toml', 'utf8');
  await migrate({ token: process.env.CLOUDFLARE_API_TOKEN, account: process.env.CLOUDFLARE_ACCOUNT_ID,
    database: config.match(/^database_id\s*=\s*"([^"]+)"/m)?.[1], files: readdirSync('migrations'), allowed: process.argv.slice(2),
    record(text) { console.log(text); if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, text + '\n'); },
    apply() { const result = spawnSync('npx', ['--yes', 'wrangler@4', 'd1', 'migrations', 'apply', 'songwarrior-stats', '--remote'], { cwd: 'out/song', stdio: 'inherit', env: process.env }); if (result.status !== 0) throw new Error('D1 migration 적용 실패. 배포를 중지합니다.'); },
  });
}
