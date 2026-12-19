import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { unlinkSync } from 'node:fs';
import { initialMigration } from '../src/core/database/migrations/001-initial.ts';
import { WorkspaceRepository } from '../src/features/workspace/repository.ts';
import { DATABASE_VERSION, migrateDatabase } from '../src/core/database/migrate.ts';

function adapter(db) {
  return {
    async execAsync(sql) {
      db.exec(sql);
    },
    async withExclusiveTransactionAsync(action) {
      db.exec('BEGIN EXCLUSIVE');
      try {
        await action(adapter(db));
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
const book = {
  id: randomUUID(),
  title: 'Meu livro',
  synopsis: '',
  color: 'clay',
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};
const idea = {
  id: randomUUID(),
  title: 'Uma ideia',
  body: 'Uma história ainda sem livro.',
  favorite: false,
  createdAt: book.createdAt,
  updatedAt: book.updatedAt,
};

test('repository preserves local books, ideas and preferences across database reopening', async () => {
  const filename = join(tmpdir(), `escreva-test-${randomUUID()}.db`);
  let db = new DatabaseSync(filename);
  try {
    db.exec(initialMigration.sql);
    const repository = new WorkspaceRepository(adapter(db));
    await repository.saveBook(book);
    await repository.saveIdea(idea);
    await repository.savePreferences({ theme: 'dark', textSize: 'large' });
    db.close();
    db = new DatabaseSync(filename);
    const recovered = await new WorkspaceRepository(adapter(db)).load();
    assert.deepEqual(recovered.books, [book]);
    assert.deepEqual(recovered.ideas, [idea]);
    assert.deepEqual(recovered.preferences, { theme: 'dark', textSize: 'large' });
  } finally {
    db.close();
    unlinkSync(filename);
  }
});

test('versioned migration can run again without erasing content and refuses newer schemas', async () => {
  const db = new DatabaseSync(':memory:');
  try {
    await migrateDatabase(adapter(db));
    await new WorkspaceRepository(adapter(db)).saveBook(book);
    await migrateDatabase(adapter(db));
    assert.equal((await new WorkspaceRepository(adapter(db)).load()).books[0].id, book.id);
    assert.equal(db.prepare('PRAGMA user_version').get().user_version, DATABASE_VERSION);
    db.exec(`PRAGMA user_version = ${DATABASE_VERSION + 1}`);
    await assert.rejects(migrateDatabase(adapter(db)), /versão mais recente/);
    assert.equal(db.prepare('SELECT count(*) AS count FROM books').get().count, 1);
  } finally {
    db.close();
  }
});

test('edits keep identity, SQL parameters protect user content and removal is soft', async () => {
  const db = new DatabaseSync(':memory:');
  try {
    db.exec(initialMigration.sql);
    const repository = new WorkspaceRepository(adapter(db));
    await repository.saveBook(book);
    await repository.saveBook({ ...book, title: "D'água; DROP TABLE ideas; --" });
    await repository.saveIdea(idea);
    await repository.saveIdea({ ...idea, favorite: true });
    const snapshot = await repository.load();
    assert.equal(snapshot.books.length, 1);
    assert.equal(snapshot.books[0].title, "D'água; DROP TABLE ideas; --");
    assert.equal(snapshot.ideas[0].favorite, true);
    await repository.removeIdea(idea.id);
    assert.equal((await repository.load()).ideas.length, 0);
    assert.equal(db.prepare('SELECT body FROM ideas WHERE id = ?').get(idea.id).body, idea.body);
  } finally {
    db.close();
  }
});

test('database constraints reject invalid records and transaction rollback preserves schema', () => {
  const db = new DatabaseSync(':memory:');
  try {
    db.exec('BEGIN');
    db.exec(initialMigration.sql);
    db.exec('ROLLBACK');
    assert.equal(
      db.prepare("SELECT count(*) AS count FROM sqlite_master WHERE name = 'books'").get().count,
      0,
    );
    db.exec(initialMigration.sql);
    assert.throws(() => db.prepare('UPDATE preferences SET theme = ?').run('invalid'));
    assert.equal(db.prepare('SELECT theme FROM preferences').get().theme, 'system');
    assert.throws(() =>
      db
        .prepare('INSERT INTO books(id, title, color, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?)')
        .run('b', '  ', 'clay', 'now', 'now'),
    );
  } finally {
    db.close();
  }
});
