// 토큰은 GitHub Secret에서 받아 고정된 Cloudflare API로만 보낸다.
// 결과에는 비밀값이나 유저 데이터 대신 상태와 오류 번호만 남긴다.
import { appendFileSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export async function checkCloudflare({ token, account, project, database, request = fetch }) {
  if (!token || !/^[a-f0-9]{32}$/i.test(account ?? '') || !/^[a-z0-9-]+$/.test(project ?? '') || !/^[a-f0-9-]{36}$/i.test(database ?? '')) {
    throw new Error('Cloudflare 토큰, 계정 ID 또는 솔솔노래 설정이 올바르지 않습니다.');
  }
  const base = `/accounts/${account}`;
  async function api(path, query) {
    try {
      const response = await request(`https://api.cloudflare.com/client/v4${path}`, {
        method: query ? 'POST' : 'GET',
        headers: { Authorization: `Bearer ${token}`, ...(query && { 'Content-Type': 'application/json' }) },
        ...(query && { body: JSON.stringify({ sql: query }) }),
        signal: AbortSignal.timeout(20000),
      });
      const body = await response.json();
      return { ok: response.ok && body.success === true, http: response.status, codes: (body.errors ?? []).map(error => error.code).filter(Number.isFinite), result: body.result };
    } catch {
      return { ok: false, http: null, codes: [], connection_error: true };
    }
  }
  const publicStatus = ({ ok, http, codes, connection_error }) => ({ ok, http, codes, ...(connection_error && { connection_error }) });
  const user = await api('/user/tokens/verify');
  const accountToken = user.ok ? null : await api(`${base}/tokens/verify`);
  const verified = user.ok ? user : accountToken;
  const userToken = user.ok && user.result?.status === 'active';
  const accountOwned = accountToken?.ok && accountToken.result?.status === 'active';
  // 일반 토큰은 자기 권한 목록의 열람까지 허용되지 않을 수 있다.
  const details = verified?.ok && verified.result?.id
    ? await api(userToken ? `/user/tokens/${encodeURIComponent(verified.result.id)}` : `${base}/tokens/${encodeURIComponent(verified.result.id)}`)
    : null;
  const [pages, metadata, query] = await Promise.all([
    api(`${base}/pages/projects/${project}`),
    api(`${base}/d1/database/${database}`),
    api(`${base}/d1/database/${database}/query`, 'SELECT 1 AS permission_check'),
  ]);
  const binding = pages.result?.deployment_configs?.production?.d1_databases?.DB;
  const report = {
    token_active: Boolean(userToken || accountOwned),
    token_type: userToken ? 'user' : accountOwned ? 'account' : 'unverified',
    token_verification: { user: publicStatus(user), ...(accountToken && { account: publicStatus(accountToken) }) },
    ...(details && { permission_details: { ...publicStatus(details), ...(details.ok && { groups: [...new Set((details.result?.policies ?? []).flatMap(policy => (policy.permission_groups ?? []).map(group => group.name)).filter(Boolean))] }) } }),
    pages_project: publicStatus(pages),
    production_db_binding_present: Boolean(binding),
    production_db_matches_config: binding ? (binding.id ?? binding.database_id) === database : null,
    d1_metadata: publicStatus(metadata),
    d1_select: publicStatus(query),
  };
  return report;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const config = readFileSync('games/song/wrangler.toml', 'utf8');
  const report = await checkCloudflare({
    token: process.env.CLOUDFLARE_API_TOKEN,
    account: process.env.CLOUDFLARE_ACCOUNT_ID,
    project: config.match(/^name\s*=\s*"([^"]+)"/m)?.[1],
    database: config.match(/^database_id\s*=\s*"([^"]+)"/m)?.[1],
  });
  const safeReport = JSON.stringify(report, null, 2).replaceAll(process.env.CLOUDFLARE_API_TOKEN, '[redacted]');
  console.log(safeReport);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `Cloudflare 조회 전용 진단 결과입니다. 배포나 DB 변경은 실행하지 않았습니다.\n\n\`\`\`json\n${safeReport}\n\`\`\`\n`);
}
