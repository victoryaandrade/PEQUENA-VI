export const studioMigration = {
  version: 2,
  sql: `
    ALTER TABLE books ADD COLUMN details TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(details));
    ALTER TABLE books ADD COLUMN status TEXT NOT NULL DEFAULT 'idea' CHECK(status IN ('idea','planning','writing','review','finished','archived'));
    ALTER TABLE books ADD COLUMN favorite INTEGER NOT NULL DEFAULT 0 CHECK(favorite IN (0,1));
    ALTER TABLE books ADD COLUMN targetWords INTEGER NOT NULL DEFAULT 0 CHECK(targetWords >= 0);
    ALTER TABLE books ADD COLUMN deadline TEXT NOT NULL DEFAULT '';
    ALTER TABLE books ADD COLUMN lastOpenedAt TEXT;
    ALTER TABLE books ADD COLUMN deletedBy TEXT;
    CREATE INDEX books_status_favorite ON books(status, favorite) WHERE deletedAt IS NULL;
    CREATE TABLE chapters (
      id TEXT PRIMARY KEY NOT NULL, bookId TEXT NOT NULL REFERENCES books(id),
      title TEXT NOT NULL CHECK(length(trim(title)) BETWEEN 1 AND 160),
      html TEXT NOT NULL DEFAULT '', text TEXT NOT NULL DEFAULT '',
      position INTEGER NOT NULL CHECK(position >= 0),
      status TEXT NOT NULL DEFAULT 'not_started' CHECK(status IN ('not_started','writing','review','finished')),
      notes TEXT NOT NULL DEFAULT '', cursor INTEGER NOT NULL DEFAULT 0 CHECK(cursor >= 0),
      createdAt TEXT NOT NULL, updatedAt TEXT NOT NULL, deletedAt TEXT, deletedBy TEXT
    );
    CREATE INDEX chapters_order ON chapters(bookId,position,id) WHERE deletedAt IS NULL;
    ALTER TABLE ideas ADD COLUMN details TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(details));
    ALTER TABLE ideas ADD COLUMN bookId TEXT REFERENCES books(id);
    ALTER TABLE ideas ADD COLUMN chapterId TEXT REFERENCES chapters(id);
    ALTER TABLE ideas ADD COLUMN deletedBy TEXT;
    CREATE TABLE entries (
      id TEXT PRIMARY KEY NOT NULL, bookId TEXT NOT NULL REFERENCES books(id),
      chapterId TEXT REFERENCES chapters(id),
      kind TEXT NOT NULL CHECK(kind IN ('structure','timeline','character','scene','conflict','objective','research','note','task')),
      title TEXT NOT NULL CHECK(length(trim(title)) BETWEEN 1 AND 160),
      fields TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(fields)),
      position INTEGER NOT NULL DEFAULT 0, completed INTEGER NOT NULL DEFAULT 0 CHECK(completed IN(0,1)),
      createdAt TEXT NOT NULL, updatedAt TEXT NOT NULL, deletedAt TEXT, deletedBy TEXT
    );
    CREATE INDEX entries_book_kind ON entries(bookId,kind,position) WHERE deletedAt IS NULL;
    CREATE TRIGGER entries_chapter_book_insert BEFORE INSERT ON entries WHEN NEW.chapterId IS NOT NULL
      BEGIN SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM chapters WHERE id=NEW.chapterId AND bookId=NEW.bookId)
      THEN RAISE(ABORT,'Chapter does not belong to book') END; END;
    CREATE TRIGGER entries_chapter_book_update BEFORE UPDATE OF chapterId,bookId ON entries WHEN NEW.chapterId IS NOT NULL
      BEGIN SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM chapters WHERE id=NEW.chapterId AND bookId=NEW.bookId)
      THEN RAISE(ABORT,'Chapter does not belong to book') END; END;
    CREATE TABLE files (
      id TEXT PRIMARY KEY NOT NULL, localUri TEXT, name TEXT NOT NULL, mime TEXT NOT NULL,
      size INTEGER NOT NULL CHECK(size >= 0), remotePath TEXT,
      syncEnabled INTEGER NOT NULL DEFAULT 0 CHECK(syncEnabled IN(0,1)),
      cloudState TEXT NOT NULL DEFAULT 'local' CHECK(cloudState IN('local','pending','uploaded','downloadable','failed')),
      createdAt TEXT NOT NULL, updatedAt TEXT NOT NULL, deletedAt TEXT, deletedBy TEXT
    );
    CREATE TABLE recordings (
      id TEXT PRIMARY KEY NOT NULL, title TEXT NOT NULL,
      fileId TEXT NOT NULL REFERENCES files(id), bookId TEXT REFERENCES books(id),
      chapterId TEXT REFERENCES chapters(id), ideaId TEXT REFERENCES ideas(id),
      duration REAL NOT NULL DEFAULT 0 CHECK(duration >= 0),
      status TEXT NOT NULL CHECK(status IN('recording','paused','ready','interrupted')),
      transcript TEXT NOT NULL DEFAULT '',
      transcriptionStatus TEXT NOT NULL DEFAULT 'none' CHECK(transcriptionStatus IN('none','processing','done','failed','cancelled')),
      createdAt TEXT NOT NULL, updatedAt TEXT NOT NULL, deletedAt TEXT, deletedBy TEXT
    );
    CREATE INDEX recordings_updated ON recordings(updatedAt DESC) WHERE deletedAt IS NULL;
    CREATE TABLE writing_sessions (
      id TEXT PRIMARY KEY NOT NULL, bookId TEXT NOT NULL REFERENCES books(id),
      chapterId TEXT NOT NULL REFERENCES chapters(id), day TEXT NOT NULL,
      wordsAdded INTEGER NOT NULL DEFAULT 0 CHECK(wordsAdded >= 0),
      durationMs INTEGER NOT NULL DEFAULT 0 CHECK(durationMs >= 0),
      createdAt TEXT NOT NULL, updatedAt TEXT NOT NULL, deletedAt TEXT, deletedBy TEXT
    );
    CREATE INDEX writing_sessions_day ON writing_sessions(day,bookId);
    ALTER TABLE preferences ADD COLUMN details TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(details));
    CREATE TABLE drafts (
      id TEXT PRIMARY KEY NOT NULL, route TEXT NOT NULL,
      data TEXT NOT NULL CHECK(json_valid(data)), updatedAt TEXT NOT NULL,
      entityType TEXT, entityId TEXT, baseVersion INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE sync_meta (
      entityType TEXT NOT NULL, entityId TEXT NOT NULL,
      localVersion INTEGER NOT NULL DEFAULT 0, remoteVersion INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY(entityType, entityId)
    );
    CREATE TABLE sync_operations (
      id TEXT PRIMARY KEY NOT NULL, entityType TEXT NOT NULL, entityId TEXT NOT NULL,
      payload TEXT NOT NULL CHECK(json_valid(payload)), localVersion INTEGER NOT NULL,
      baseVersion INTEGER NOT NULL DEFAULT 0, attempts INTEGER NOT NULL DEFAULT 0,
      state TEXT NOT NULL DEFAULT 'pending' CHECK(state IN('pending','inflight','retry','conflict')),
      nextAttemptAt TEXT NOT NULL, createdAt TEXT NOT NULL
    );
    CREATE INDEX sync_operations_pending ON sync_operations(state,nextAttemptAt,createdAt);
    CREATE TABLE sync_conflicts (
      id TEXT PRIMARY KEY NOT NULL, entityType TEXT NOT NULL, entityId TEXT NOT NULL,
      localPayload TEXT NOT NULL CHECK(json_valid(localPayload)),
      remotePayload TEXT NOT NULL CHECK(json_valid(remotePayload)),
      remoteVersion INTEGER NOT NULL, createdAt TEXT NOT NULL, resolvedAt TEXT
    );
    CREATE UNIQUE INDEX sync_conflict_open ON sync_conflicts(entityType,entityId) WHERE resolvedAt IS NULL;
    CREATE TABLE document_versions (
      id TEXT PRIMARY KEY NOT NULL, entityType TEXT NOT NULL, entityId TEXT NOT NULL,
      payload TEXT NOT NULL CHECK(json_valid(payload)), reason TEXT NOT NULL,
      protected INTEGER NOT NULL DEFAULT 0 CHECK(protected IN(0,1)), createdAt TEXT NOT NULL
    );
    CREATE INDEX versions_document ON document_versions(entityType,entityId,createdAt DESC);
    CREATE TABLE sync_state (id INTEGER PRIMARY KEY CHECK(id=1), cursor INTEGER NOT NULL DEFAULT 0);
    INSERT INTO sync_state(id,cursor) VALUES(1,0);
    CREATE TRIGGER ideas_chapter_book_insert BEFORE INSERT ON ideas WHEN NEW.chapterId IS NOT NULL
      BEGIN SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM chapters WHERE id=NEW.chapterId AND bookId=NEW.bookId)
      THEN RAISE(ABORT,'Chapter does not belong to book') END; END;
    CREATE TRIGGER ideas_chapter_book_update BEFORE UPDATE OF chapterId,bookId ON ideas WHEN NEW.chapterId IS NOT NULL
      BEGIN SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM chapters WHERE id=NEW.chapterId AND bookId=NEW.bookId)
      THEN RAISE(ABORT,'Chapter does not belong to book') END; END;
    CREATE TRIGGER recordings_chapter_book_insert BEFORE INSERT ON recordings WHEN NEW.chapterId IS NOT NULL
      BEGIN SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM chapters WHERE id=NEW.chapterId AND bookId=NEW.bookId)
      THEN RAISE(ABORT,'Chapter does not belong to book') END; END;
    CREATE TRIGGER recordings_chapter_book_update BEFORE UPDATE OF chapterId,bookId ON recordings WHEN NEW.chapterId IS NOT NULL
      BEGIN SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM chapters WHERE id=NEW.chapterId AND bookId=NEW.bookId)
      THEN RAISE(ABORT,'Chapter does not belong to book') END; END;
  `,
};
