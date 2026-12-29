// 개발 서버와 테스트에서 쓰는 메모리 DB. Cloudflare D1과 같은 모양으로 감싼다.
import { readdirSync, readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

export function openDb() {
  const db = new DatabaseSync(':memory:');
  const dir = new URL('./migrations/', import.meta.url);
  for (const file of readdirSync(dir).sort()) db.exec(readFileSync(new URL(file, dir), 'utf8'));
  const prepare = (sql, args = []) => ({
    bind: (...values) => prepare(sql, values),
    first: async () => db.prepare(sql).get(...args) ?? null,
    run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...args).changes) } }),
    all: () => ({ results: db.prepare(sql).all(...args) }),
  });
  return {
    prepare: (sql) => prepare(sql),
    async batch(statements) {
      db.exec('BEGIN');
      try { const out = statements.map((s) => s.all()); db.exec('COMMIT'); return out; }
      catch (error) { db.exec('ROLLBACK'); throw error; }
    },
  };
}
