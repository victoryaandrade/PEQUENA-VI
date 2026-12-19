import type { SQLiteDatabase } from 'expo-sqlite';
import type { Book, Idea, Preferences, WorkspaceSnapshot } from '@/shared/types/workspace';

type IdeaRow = Omit<Idea, 'favorite'> & { favorite: number };

export class WorkspaceRepository {
  private readonly db: SQLiteDatabase;
  constructor(db: SQLiteDatabase) {
    this.db = db;
  }

  async load(): Promise<WorkspaceSnapshot> {
    const [books, rows, preferences] = await Promise.all([
      this.db.getAllAsync<Book>(
        'SELECT id, title, synopsis, color, createdAt, updatedAt FROM books WHERE deletedAt IS NULL ORDER BY updatedAt DESC',
      ),
      this.db.getAllAsync<IdeaRow>(
        'SELECT id, title, body, favorite, createdAt, updatedAt FROM ideas WHERE deletedAt IS NULL ORDER BY updatedAt DESC',
      ),
      this.db.getFirstAsync<Preferences>('SELECT theme, textSize FROM preferences WHERE id = 1'),
    ]);
    return {
      books,
      ideas: rows.map((row) => ({ ...row, favorite: row.favorite === 1 })),
      preferences: preferences ?? { theme: 'system', textSize: 'regular' },
    };
  }

  async saveBook(book: Book): Promise<void> {
    await this.db.runAsync(
      `INSERT INTO books(id, title, synopsis, color, createdAt, updatedAt) VALUES(?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET title=excluded.title, synopsis=excluded.synopsis, color=excluded.color, updatedAt=excluded.updatedAt`,
      book.id,
      book.title,
      book.synopsis,
      book.color,
      book.createdAt,
      book.updatedAt,
    );
  }

  async saveIdea(idea: Idea): Promise<void> {
    await this.db.runAsync(
      `INSERT INTO ideas(id, title, body, favorite, createdAt, updatedAt) VALUES(?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET title=excluded.title, body=excluded.body, favorite=excluded.favorite, updatedAt=excluded.updatedAt`,
      idea.id,
      idea.title,
      idea.body,
      Number(idea.favorite),
      idea.createdAt,
      idea.updatedAt,
    );
  }

  async removeIdea(id: string): Promise<void> {
    await this.db.runAsync(
      'UPDATE ideas SET deletedAt = ?, updatedAt = ? WHERE id = ?',
      new Date().toISOString(),
      new Date().toISOString(),
      id,
    );
  }

  async savePreferences(preferences: Preferences): Promise<void> {
    await this.db.runAsync(
      'INSERT INTO preferences(id,theme,textSize) VALUES(1,?,?) ON CONFLICT(id) DO UPDATE SET theme=excluded.theme,textSize=excluded.textSize',
      preferences.theme,
      preferences.textSize,
    );
  }
}
