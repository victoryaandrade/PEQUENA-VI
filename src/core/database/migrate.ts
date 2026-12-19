import type { SQLiteDatabase } from 'expo-sqlite';
import { initialMigration } from './migrations/001-initial.ts';
import { studioMigration } from './migrations/002-studio.ts';

export const databaseMigrations = [initialMigration, studioMigration];
export const DATABASE_VERSION = studioMigration.version;

export async function migrateDatabase(db: SQLiteDatabase): Promise<void> {
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const version = row?.user_version ?? 0;
  if (version > DATABASE_VERSION) {
    throw new Error('Esta base precisa de uma versão mais recente do Pequena Vi.');
  }
  for (const migration of databaseMigrations) {
    if (version < migration.version) {
      await db.withExclusiveTransactionAsync(async (transaction) => {
        await transaction.execAsync(migration.sql);
        await transaction.execAsync(`PRAGMA user_version = ${migration.version}`);
      });
    }
  }
}
