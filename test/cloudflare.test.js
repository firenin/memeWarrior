import test from 'node:test';
import assert from 'node:assert/strict';
import { checkCloudflare } from '../tools/check-cloudflare.mjs';

const setup = { token: 'private-test-value', account: 'a'.repeat(32), project: 'songwarrior90', database: '12345678-1234-1234-1234-123456789abc' };
const response = (result, errors = []) => ({ ok: !errors.length, status: errors.length ? 403 : 200, json: async () => ({ success: !errors.length, result, errors }) });

test('토큰과 유저 데이터를 노출하지 않고 Pages·D1 접근을 구분한다', async () => {
  const calls = [];
  const report = await checkCloudflare({ ...setup, request: async (url, options) => {
    calls.push([url, options]);
    assert.equal(new URL(url).origin, 'https://api.cloudflare.com');
    assert.equal(options.headers.Authorization, `Bearer ${setup.token}`);
    if (url.endsWith('/tokens/verify')) return response({ id: 'token-id', status: 'active', secret: setup.token });
    if (url.endsWith('/tokens/token-id')) return response(null, [{ code: 10000 }]);
    if (url.includes('/pages/projects/')) return response({ deployment_configs: { production: { d1_databases: { DB: { id: setup.database } }, env_vars: { PRIVATE: setup.token } } } });
    return response(null, [{ code: 7403 }]);
  } });
  assert.equal(report.token_active, true);
  assert.equal(report.pages_project.ok, true);
  assert.equal(report.production_db_matches_config, true);
  assert.equal(report.d1_select.ok, false);
  assert.deepEqual(report.d1_select.codes, [7403]);
  assert.equal(JSON.stringify(report).includes(setup.token), false);
  assert.equal(JSON.stringify(report).includes('env_vars'), false);
  const posts = calls.filter(([, options]) => options.method === 'POST');
  assert.equal(posts.length, 1);
  assert.deepEqual(JSON.parse(posts[0][1].body), { sql: 'SELECT 1 AS permission_check' });
});

test('계정 소유 토큰과 운영 DB 연결 불일치를 확인한다', async () => {
  const report = await checkCloudflare({ ...setup, request: async (url) => {
    if (url.endsWith('/user/tokens/verify')) return response(null, [{ code: 1000 }]);
    if (url.endsWith('/tokens/verify')) return response({ id: 'account-token', status: 'active' });
    if (url.endsWith('/tokens/account-token')) return response({ policies: [{ permission_groups: [{ name: 'Pages Write' }, { name: 'D1 Read' }] }] });
    if (url.includes('/pages/projects/')) return response({ deployment_configs: { production: { d1_databases: { DB: { id: 'another-database' } } } } });
    return response([]);
  } });
  assert.equal(report.token_active, true);
  assert.equal(report.token_type, 'account');
  assert.equal(report.production_db_matches_config, false);
  assert.equal(report.d1_select.ok, true);
  assert.deepEqual(report.permission_details.groups, ['Pages Write', 'D1 Read']);
});

test('잘못된 계정 설정을 거절하고 연결 오류에도 비밀값을 노출하지 않는다', async () => {
  let called = false;
  await assert.rejects(checkCloudflare({ ...setup, account: '../other', request: async () => { called = true; } }));
  assert.equal(called, false);
  const report = await checkCloudflare({ ...setup, request: async () => { throw new Error(setup.token); } });
  assert.equal(report.token_active, false);
  assert.equal(report.d1_select.connection_error, true);
  assert.equal(JSON.stringify(report).includes(setup.token), false);
});
