import type { SQLiteDatabase } from 'expo-sqlite';
import { initialMigration } from './migrations/001-initial.ts';

export async function migrateDatabase(db: SQLiteDatabase): Promise<void> {
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const version = row?.user_version ?? 0;
  if (version > initialMigration.version) {
    throw new Error('Esta base precisa de uma versão mais recente do Escreva.');
  }
  if (version < initialMigration.version) {
    await db.withExclusiveTransactionAsync(async (transaction) => {
      await transaction.execAsync(initialMigration.sql);
      await transaction.execAsync(`PRAGMA user_version = ${initialMigration.version}`);
    });
  }
}
