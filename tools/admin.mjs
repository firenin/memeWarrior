// 관리자 전용. wrangler로 이 게임의 Cloudflare 계정에 로그인된 컴퓨터에서만 동작한다.
//   node tools/admin.mjs status               유저와 뽑기 수 보기
//   node tools/admin.mjs reset records --yes  콜렉션·최초 보유자·SSR 알림만 지우고 닉네임은 남긴다
//   node tools/admin.mjs reset all --yes      닉네임까지 모두 지운다
// 지우기 전에 backups/에 백업한다. 끝에 --local을 붙이면 실제 서버가 아니라 이 컴퓨터의 시험용 DB에 한다.
import { spawnSync } from 'node:child_process';
import { mkdirSync, statSync } from 'node:fs';

const args = process.argv.slice(2);
const where = args.includes('--local') ? '--local' : '--remote';
const [command, scope] = args.filter((a) => !a.startsWith('--'));
const DB = 'memewarrior-stats';
const TABLES = { records: ['owned', 'cards', 'feed'], all: ['owned', 'cards', 'feed', 'requests', 'votes', 'wishes', 'likes', 'goods', 'photo_reports', 'photos', 'marks', 'home_visits', 'guests', 'friends', 'accounts', 'mail_codes', 'homes', 'players'] };
const fail = (message) => { console.error(message); process.exit(1); };

// Windows의 npx는 셸이 있어야 실행된다. 아래 인자는 모두 이 파일에 적힌 고정 값이다.
function wrangler(...rest) {
  const line = ['npx', '--yes', 'wrangler', 'd1', ...rest].map((a) => (/[\s*();,]/.test(a) ? `"${a}"` : a)).join(' ');
  const out = spawnSync(line, { shell: true, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, WRANGLER_SEND_METRICS: 'false', WRANGLER_HIDE_BANNER: 'true' } });
  if (out.status !== 0) fail(`실패해서 멈췄다.\n${out.stderr || out.stdout}`);
  return out.stdout;
}
const sql = (command_) => JSON.parse(wrangler('execute', DB, where, '--json', '--command', command_));
function status(label) {
  const [{ results: [r] }] = sql('SELECT (SELECT COUNT(*) FROM players) AS players, (SELECT COUNT(*) FROM owned) AS owned, (SELECT TOTAL(pulls) FROM cards) AS pulls, (SELECT COUNT(*) FROM feed) AS feed');
  console.log(`${label}: 유저 ${r.players}명, 뽑기 ${r.pulls}번, 가진 카드 ${r.owned}종, SSR 알림 ${r.feed}개`);
}

if (command === 'status') status('지금');
else if (command === 'reset') {
  if (!TABLES[scope]) fail('records(기록만) 또는 all(닉네임까지) 중 하나를 고른다');
  status('지우기 전');
  if (!args.includes('--yes')) fail('아직 지우지 않았다. 정말 지우려면 끝에 --yes를 붙인다.');
  mkdirSync('backups', { recursive: true });
  const file = `backups/${new Date().toISOString().replace(/[:.]/g, '-')}.sql`;
  wrangler('export', DB, where, '--no-schema', '--output', file, '--skip-confirmation');
  if (!statSync(file).size) fail('백업 파일이 비어 있어 멈췄다');
  console.log(`백업: ${file} (유저의 비밀 값이 들어 있으니 공유하지 않는다)`);
  sql(TABLES[scope].map((t) => `DELETE FROM ${t}`).join('; '));
  status('지운 뒤');
} else fail('사용법: node tools/admin.mjs status | reset records|all --yes');
