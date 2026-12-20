import { DatabaseSync } from 'node:sqlite';
import { migrateDatabase } from '../../src/core/database/migrate.ts';

export function sqliteAdapter(db) {
  return {
    async execAsync(sql) {
      db.exec(sql);
    },
    async withExclusiveTransactionAsync(action) {
      db.exec('BEGIN EXCLUSIVE');
      try {
        await action(sqliteAdapter(db));
        db.exec('COMMIT');
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    },
    async getAllAsync(sql, ...args) {
      return db
        .prepare(sql)
        .all(...args)
        .map((row) => ({ ...row }));
    },
    async getFirstAsync(sql, ...args) {
      const row = db.prepare(sql).get(...args);
      return row ? { ...row } : null;
    },
    async runAsync(sql, ...args) {
      return db.prepare(sql).run(...args);
    },
  };
}
export async function testDatabase() {
  const db = new DatabaseSync(':memory:');
  const adapter = sqliteAdapter(db);
  await migrateDatabase(adapter);
  return { db, adapter };
}
