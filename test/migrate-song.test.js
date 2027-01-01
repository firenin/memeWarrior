import test from 'node:test';
import assert from 'node:assert/strict';
import { migrate, pendingMigrations } from '../tools/migrate-song.mjs';

test('미승인 migration은 DB 변경 전에 거절한다', () => {
  assert.throws(() => pendingMigrations(['0001.sql', '0015.sql', '0016.sql'], new Set(['0001.sql']), ['0015.sql']), /범위 밖/);
});
test('백업 복구 지점이 확인되어야 migration을 실행한다', async () => {
  for (const bookmark of [null, '00000001-abcdef']) {
    const events = [];
    await migrate({ token: 'test-only', account: 'a'.repeat(32), database: '1'.repeat(8) + '-1111-1111-1111-' + '1'.repeat(12), files: ['0015.sql'], allowed: ['0015.sql'],
      request: async (url) => ({ ok: true, json: async () => ({ success: true, result: url.endsWith('/query') ? [{ results: [] }] : { bookmark } }) }),
      record: () => events.push('record'), apply: async () => events.push('apply'),
    }).then(() => assert.ok(bookmark), () => assert.equal(bookmark, null));
    assert.deepEqual(events, bookmark ? ['record', 'apply', 'record'] : []);
  }
});
