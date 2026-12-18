// Espaço local da etapa 1. A autenticação usará um banco separado por UUID de usuário.
export const initialMigration = {
  version: 1,
  sql: `
    CREATE TABLE books (
      id TEXT PRIMARY KEY NOT NULL,
      title TEXT NOT NULL CHECK(length(trim(title)) BETWEEN 1 AND 160),
      synopsis TEXT NOT NULL DEFAULT '',
      color TEXT NOT NULL CHECK(color IN ('clay', 'forest', 'sand')),
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL,
      deletedAt TEXT
    );
    CREATE INDEX books_updated ON books(updatedAt DESC) WHERE deletedAt IS NULL;
    CREATE TABLE ideas (
      id TEXT PRIMARY KEY NOT NULL,
      title TEXT NOT NULL CHECK(length(trim(title)) BETWEEN 1 AND 160),
      body TEXT NOT NULL CHECK(length(trim(body)) > 0),
      favorite INTEGER NOT NULL DEFAULT 0 CHECK(favorite IN (0, 1)),
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL,
      deletedAt TEXT
    );
    CREATE INDEX ideas_updated ON ideas(updatedAt DESC) WHERE deletedAt IS NULL;
    CREATE TABLE preferences (
      id INTEGER PRIMARY KEY CHECK(id = 1),
      theme TEXT NOT NULL CHECK(theme IN ('system', 'light', 'dark')),
      textSize TEXT NOT NULL CHECK(textSize IN ('regular', 'large'))
    );
    INSERT INTO preferences(id, theme, textSize) VALUES(1, 'system', 'regular');
  `,
};
