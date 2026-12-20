import type { SQLiteDatabase, SQLiteBindValue } from 'expo-sqlite';
import { WorkspaceRepository } from './repository.ts';
import { WriteQueue } from '../../core/database/WriteQueue.ts';
import { LOCAL_OWNER_ID } from '../../core/database/scope.ts';
import { countWords } from '../../shared/utils/text.ts';
import { defaultBookSettings, defaultStudioPreferences } from '../../shared/types/studio.ts';
import type {
  Chapter,
  CreativeEntry,
  DocumentVersion,
  Draft,
  EntityKind,
  Recording,
  StoredFile,
  StudioBook,
  StudioIdea,
  StudioPreferences,
  StudioSnapshot,
  SyncConflict,
  SyncOperation,
  TrashItem,
  WritingSession,
} from '../../shared/types/studio.ts';

export type RawRecord = Record<string, SQLiteBindValue>;
type Meta = { localVersion: number; remoteVersion: number };
const tables: Record<EntityKind, string> = {
  books: 'books',
  ideas: 'ideas',
  chapters: 'chapters',
  entries: 'entries',
  recordings: 'recordings',
  files: 'files',
  settings: 'preferences',
  writing_sessions: 'writing_sessions',
};
const kinds = Object.keys(tables) as EntityKind[];
export function isEntityKind(value: string): value is EntityKind {
  return kinds.includes(value as EntityKind);
}

function object(value: unknown): Record<string, unknown> {
  const parsed: unknown = typeof value === 'string' ? JSON.parse(value) : value;
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed))
    throw new Error('Registro inválido.');
  return parsed as Record<string, unknown>;
}
function decoded<T>(row: RawRecord): T {
  const result: Record<string, unknown> = { ...row };
  if ('favorite' in row) result.favorite = row.favorite === 1;
  if ('completed' in row) result.completed = row.completed === 1;
  if ('syncEnabled' in row) result.syncEnabled = row.syncEnabled === 1;
  if ('fields' in row) result.fields = object(row.fields);
  return result as T;
}

export class StudioRepository {
  readonly queue = new WriteQueue();
  readonly ownerId: string;
  private readonly db: SQLiteDatabase;
  private readonly id: () => string;
  private readonly now: () => string;
  private readonly acknowledgements = new Set<
    (kind: EntityKind, id: string, version: number) => void
  >();
  onAcknowledged(listener: (kind: EntityKind, id: string, version: number) => void): () => void {
    this.acknowledgements.add(listener);
    return () => {
      this.acknowledgements.delete(listener);
    };
  }

  constructor(
    db: SQLiteDatabase,
    options: { ownerId?: string; createId?: () => string; now?: () => string } = {},
  ) {
    this.db = db;
    this.ownerId = options.ownerId ?? LOCAL_OWNER_ID;
    this.id = options.createId ?? (() => globalThis.crypto.randomUUID());
    this.now = options.now ?? (() => new Date().toISOString());
  }

  private async raw(kind: EntityKind, id: string, db = this.db): Promise<RawRecord | null> {
    return db.getFirstAsync<RawRecord>(
      `SELECT * FROM ${tables[kind]} WHERE id=?`,
      kind === 'settings' ? 1 : id,
    );
  }
  private async incoming(
    kind: EntityKind,
    id: string,
    data: RawRecord,
    db = this.db,
  ): Promise<RawRecord> {
    const existing = await this.raw(kind, id, db);
    if (kind === 'files') {
      if (
        typeof data.remotePath !== 'string' ||
        !data.remotePath.startsWith(`${this.ownerId}/${id}.`) ||
        !/^[a-zA-Z0-9/-]+\.(png|jpg|wav|m4a|mp4|pdf|docx|txt)$/.test(data.remotePath)
      )
        throw new Error('Arquivo remoto não pertence à conta aberta.');
      return {
        ...data,
        localUri: existing?.localUri ?? null,
        cloudState: existing?.localUri ? 'uploaded' : 'downloadable',
      };
    }
    if (kind === 'books') return { ...data, lastOpenedAt: existing?.lastOpenedAt ?? null };
    if (kind === 'chapters') return { ...data, cursor: existing?.cursor ?? 0 };
    return data;
  }
  markFileUploaded(id: string, path: string): Promise<void> {
    return this.queue.run(async () => {
      await this.db.runAsync(
        "UPDATE files SET remotePath=?,cloudState='uploaded' WHERE id=?",
        path,
        id,
      );
    });
  }
  markFileDownloaded(id: string, uri: string): Promise<void> {
    return this.queue.run(async () => {
      await this.db.runAsync(
        "UPDATE files SET localUri=?,cloudState='uploaded' WHERE id=?",
        uri,
        id,
      );
    });
  }

  private async putRaw(db: SQLiteDatabase, kind: EntityKind, input: RawRecord): Promise<void> {
    const columns = await db.getAllAsync<{ name: string }>(`PRAGMA table_info(${tables[kind]})`);
    const allowed = new Set(columns.map((column) => column.name));
    const pairs = Object.entries(input).filter(([key]) => allowed.has(key));
    if (!pairs.some(([key]) => key === 'id')) throw new Error('Registro sem identificador.');
    for (const [, value] of pairs) {
      if (value !== null && !['string', 'number'].includes(typeof value))
        throw new Error('Formato de registro inválido.');
    }
    const names = pairs.map(([key]) => `"${key}"`);
    await db.runAsync(
      `INSERT INTO ${tables[kind]}(${names.join(',')}) VALUES(${names.map(() => '?').join(',')})
       ON CONFLICT(id) DO UPDATE SET ${names
         .filter((name) => name !== '"id"')
         .map((name) => `${name}=excluded.${name}`)
         .join(',')}`,
      ...pairs.map(([, value]) => value),
    );
  }

  private async enqueue(
    db: SQLiteDatabase,
    kind: EntityKind,
    id: string,
    payload: RawRecord,
  ): Promise<void> {
    await db.runAsync('INSERT OR IGNORE INTO sync_meta(entityType,entityId) VALUES(?,?)', kind, id);
    await db.runAsync(
      'UPDATE sync_meta SET localVersion=localVersion+1 WHERE entityType=? AND entityId=?',
      kind,
      id,
    );
    const meta = await db.getFirstAsync<Meta>(
      'SELECT localVersion,remoteVersion FROM sync_meta WHERE entityType=? AND entityId=?',
      kind,
      id,
    );
    // Só operações nunca enviadas podem ser substituídas. Tentativas ambíguas mantêm UUID e payload.
    await db.runAsync(
      'DELETE FROM sync_operations WHERE entityType=? AND entityId=? AND attempts=0 AND state!=?',
      kind,
      id,
      'conflict',
    );
    const conflict = await db.getFirstAsync<{ id: string }>(
      'SELECT id FROM sync_conflicts WHERE entityType=? AND entityId=? AND resolvedAt IS NULL',
      kind,
      id,
    );
    if (conflict)
      await db.runAsync(
        'UPDATE sync_conflicts SET localPayload=? WHERE id=?',
        JSON.stringify(payload),
        conflict.id,
      );
    await db.runAsync(
      'INSERT INTO sync_operations(id,entityType,entityId,payload,localVersion,baseVersion,state,nextAttemptAt,createdAt) VALUES(?,?,?,?,?,?,?,?,?)',
      this.id(),
      kind,
      id,
      JSON.stringify(payload),
      meta?.localVersion ?? 1,
      meta?.remoteVersion ?? 0,
      conflict ? 'conflict' : 'pending',
      this.now(),
      this.now(),
    );
  }

  private async version(
    db: SQLiteDatabase,
    kind: EntityKind,
    id: string,
    payload: RawRecord,
    reason: string,
    protect = false,
  ): Promise<void> {
    const last = await db.getFirstAsync<{ createdAt: string; payload: string }>(
      'SELECT createdAt,payload FROM document_versions WHERE entityType=? AND entityId=? ORDER BY createdAt DESC LIMIT 1',
      kind,
      id,
    );
    const json = JSON.stringify(payload);
    if (!protect && last?.payload === json) return;
    if (
      !protect &&
      reason === 'autosave' &&
      last &&
      Date.parse(this.now()) - Date.parse(last.createdAt) < 5000
    )
      return;
    await db.runAsync(
      'INSERT INTO document_versions(id,entityType,entityId,payload,reason,protected,createdAt) VALUES(?,?,?,?,?,?,?)',
      this.id(),
      kind,
      id,
      json,
      reason,
      Number(protect),
      this.now(),
    );
    const preferences = await db.getFirstAsync<{ details: string }>(
      'SELECT details FROM preferences WHERE id=1',
    );
    const retention = Math.max(
      10,
      Math.min(5000, Number(object(preferences?.details ?? '{}').versionRetention) || 50),
    );
    await db.runAsync(
      `DELETE FROM document_versions WHERE entityType=? AND entityId=? AND protected=0 AND id NOT IN
       (SELECT id FROM document_versions WHERE entityType=? AND entityId=? AND protected=0 ORDER BY createdAt DESC LIMIT ?)`,
      kind,
      id,
      kind,
      id,
      retention,
    );
  }

  private change(
    kind: EntityKind,
    id: string,
    write: (db: SQLiteDatabase) => Promise<void>,
    reason = 'edit',
    draftId?: string,
  ): Promise<void> {
    return this.queue.run(() =>
      this.db.withExclusiveTransactionAsync(async (db) => {
        const previous = await this.raw(kind, id, db);
        const draft = draftId
          ? await db.getFirstAsync<{ baseVersion: number }>(
              'SELECT baseVersion FROM drafts WHERE id=?',
              draftId,
            )
          : null;
        const meta = draft
          ? await db.getFirstAsync<Meta>(
              'SELECT localVersion,remoteVersion FROM sync_meta WHERE entityType=? AND entityId=?',
              kind,
              id,
            )
          : null;
        await write(db);
        const next = await this.raw(kind, id, db);
        if (!next) throw new Error('Gravação não confirmada.');
        if (previous && (kind === 'books' || kind === 'chapters'))
          await this.version(db, kind, id, previous, reason);
        if (draft && meta && previous && draft.baseVersion < meta.remoteVersion) {
          await this.version(db, kind, id, previous, 'draft_conflict_remote', true);
          await this.version(db, kind, id, next, 'draft_conflict_local', true);
          await db.runAsync(
            `INSERT INTO sync_conflicts(id,entityType,entityId,localPayload,remotePayload,remoteVersion,createdAt)
          VALUES(?,?,?,?,?,?,?) ON CONFLICT(entityType,entityId) WHERE resolvedAt IS NULL DO UPDATE SET localPayload=excluded.localPayload`,
            this.id(),
            kind,
            id,
            JSON.stringify(next),
            JSON.stringify(previous),
            meta.remoteVersion,
            this.now(),
          );
        }
        await this.enqueue(db, kind, id, next);
      }),
    );
  }

  async load(): Promise<StudioSnapshot> {
    const base = await new WorkspaceRepository(this.db).load();
    const [
      bookRows,
      ideaRows,
      chapters,
      entries,
      recordings,
      files,
      sessions,
      drafts,
      preferences,
      conflicts,
      count,
    ] = await Promise.all([
      this.db.getAllAsync<RawRecord>(
        'SELECT * FROM books WHERE deletedAt IS NULL ORDER BY updatedAt DESC',
      ),
      this.db.getAllAsync<RawRecord>(
        'SELECT * FROM ideas WHERE deletedAt IS NULL ORDER BY updatedAt DESC',
      ),
      this.db.getAllAsync<RawRecord>(
        'SELECT * FROM chapters WHERE deletedAt IS NULL ORDER BY bookId,position,id',
      ),
      this.db.getAllAsync<RawRecord>(
        'SELECT * FROM entries WHERE deletedAt IS NULL ORDER BY position,createdAt',
      ),
      this.db.getAllAsync<RawRecord>(
        'SELECT * FROM recordings WHERE deletedAt IS NULL ORDER BY createdAt DESC',
      ),
      this.db.getAllAsync<RawRecord>('SELECT * FROM files WHERE deletedAt IS NULL'),
      this.db.getAllAsync<RawRecord>(
        'SELECT * FROM writing_sessions WHERE deletedAt IS NULL ORDER BY day DESC',
      ),
      this.db.getAllAsync<{ id: string; route: string; data: string; updatedAt: string }>(
        'SELECT * FROM drafts ORDER BY updatedAt DESC',
      ),
      this.db.getFirstAsync<{ details: string }>('SELECT details FROM preferences WHERE id=1'),
      this.db.getAllAsync<SyncConflict>(
        'SELECT * FROM sync_conflicts WHERE resolvedAt IS NULL ORDER BY createdAt',
      ),
      this.db.getFirstAsync<{ count: number }>('SELECT count(*) AS count FROM sync_operations'),
    ]);
    const trash: TrashItem[] = [];
    for (const kind of kinds.filter(
      (kind) => !['settings', 'writing_sessions', 'files'].includes(kind),
    )) {
      const rows = await this.db.getAllAsync<{ id: string; title: string; deletedAt: string }>(
        `SELECT id,title,deletedAt FROM ${tables[kind]} WHERE deletedAt IS NOT NULL ORDER BY deletedAt DESC`,
      );
      trash.push(...rows.map((row) => ({ ...row, entityType: kind })));
    }
    return {
      books: bookRows.map((row) => ({
        ...decoded<StudioBook>(row),
        settings: { ...defaultBookSettings, ...object(row.details) },
      })),
      ideas: ideaRows.map((row) => ({
        ...decoded<StudioIdea>(row),
        category: '',
        tags: [],
        ...object(row.details),
      })),
      preferences: {
        ...defaultStudioPreferences,
        ...base.preferences,
        ...object(preferences?.details ?? '{}'),
      },
      chapters: chapters.map(decoded<Chapter>),
      entries: entries.map(decoded<CreativeEntry>),
      recordings: recordings.map(decoded<Recording>),
      files: files.map(decoded<StoredFile>),
      sessions: sessions.map(decoded<WritingSession>),
      drafts: drafts.map((draft) => ({ ...draft, data: object(draft.data) })),
      trash,
      conflicts,
      pendingSync: count?.count ?? 0,
      remoteVersions: Object.fromEntries(
        (
          await this.db.getAllAsync<{
            entityType: string;
            entityId: string;
            remoteVersion: number;
          }>('SELECT entityType,entityId,remoteVersion FROM sync_meta')
        ).map((row) => [`${row.entityType}:${row.entityId}`, row.remoteVersion]),
      ),
    };
  }

  saveBook(book: StudioBook, draftId?: string): Promise<void> {
    return this.change(
      'books',
      book.id,
      async (db) => {
        if (book.settings.coverFileId && !(await this.raw('files', book.settings.coverFileId, db)))
          throw new Error('Imagem de capa não encontrada.');
        await new WorkspaceRepository(db).saveBook(book);
        await db.runAsync(
          'UPDATE books SET details=?,status=?,favorite=?,targetWords=?,deadline=?,lastOpenedAt=? WHERE id=?',
          JSON.stringify(book.settings),
          book.status,
          Number(book.favorite),
          book.targetWords,
          book.deadline,
          book.lastOpenedAt,
          book.id,
        );
        if (draftId) await db.runAsync('DELETE FROM drafts WHERE id=?', draftId);
      },
      'edit',
      draftId,
    );
  }
  saveIdea(idea: StudioIdea, draftId?: string): Promise<void> {
    return this.change(
      'ideas',
      idea.id,
      async (db) => {
        await new WorkspaceRepository(db).saveIdea(idea);
        await db.runAsync(
          'UPDATE ideas SET details=?,bookId=?,chapterId=? WHERE id=?',
          JSON.stringify({ category: idea.category, tags: idea.tags }),
          idea.bookId,
          idea.chapterId,
          idea.id,
        );
        if (draftId) await db.runAsync('DELETE FROM drafts WHERE id=?', draftId);
      },
      'edit',
      draftId,
    );
  }
  saveChapter(chapter: Chapter, reason = 'autosave', draftId?: string): Promise<void> {
    return this.change(
      'chapters',
      chapter.id,
      async (db) => {
        const existing = await this.raw('chapters', chapter.id, db);
        const next = await db.getFirstAsync<{ position: number }>(
          'SELECT coalesce(max(position),-1)+1 AS position FROM chapters WHERE bookId=? AND deletedAt IS NULL',
          chapter.bookId,
        );
        await this.putRaw(db, 'chapters', {
          ...chapter,
          position: existing ? Number(existing.position) : (next?.position ?? 0),
        });
        const added = Math.max(
          0,
          countWords(chapter.text) - countWords(String(existing?.text ?? '')),
        );
        if (added > 0) {
          const date = new Date(this.now());
          const day = [
            date.getFullYear(),
            String(date.getMonth() + 1).padStart(2, '0'),
            String(date.getDate()).padStart(2, '0'),
          ].join('-');
          const previous = await db.getFirstAsync<RawRecord>(
            'SELECT * FROM writing_sessions WHERE chapterId=? AND day=? AND deletedAt IS NULL',
            chapter.id,
            day,
          );
          const session: RawRecord = {
            id: previous?.id ?? this.id(),
            bookId: chapter.bookId,
            chapterId: chapter.id,
            day,
            wordsAdded: Number(previous?.wordsAdded ?? 0) + added,
            durationMs: Number(previous?.durationMs ?? 0),
            createdAt: previous?.createdAt ?? this.now(),
            updatedAt: this.now(),
          };
          await this.putRaw(db, 'writing_sessions', session);
          await this.enqueue(db, 'writing_sessions', String(session.id), session);
        }
        if (draftId) await db.runAsync('DELETE FROM drafts WHERE id=?', draftId);
      },
      reason,
      draftId,
    );
  }
  saveEntry(entry: CreativeEntry): Promise<void> {
    return this.change('entries', entry.id, (db) =>
      this.putRaw(db, 'entries', {
        ...entry,
        fields: JSON.stringify(entry.fields),
        completed: Number(entry.completed),
      }),
    );
  }
  saveRecording(recording: Recording): Promise<void> {
    return this.change('recordings', recording.id, (db) =>
      this.putRaw(db, 'recordings', { ...recording }),
    );
  }
  saveFile(file: StoredFile): Promise<void> {
    return this.change('files', file.id, (db) =>
      this.putRaw(db, 'files', { ...file, syncEnabled: Number(file.syncEnabled) }),
    );
  }
  savePreferences(preferences: StudioPreferences): Promise<void> {
    return this.change('settings', this.ownerId, async (db) => {
      await new WorkspaceRepository(db).savePreferences(preferences);
      await db.runAsync('UPDATE preferences SET details=? WHERE id=1', JSON.stringify(preferences));
    });
  }
  saveSession(session: WritingSession): Promise<void> {
    return this.change('writing_sessions', session.id, (db) =>
      this.putRaw(db, 'writing_sessions', { ...session }),
    );
  }
  duplicateBook(id: string): Promise<string> {
    const newId = this.id();
    return this.queue.run(async () => {
      await this.db.withExclusiveTransactionAsync(async (db) => {
        const original = await this.raw('books', id, db);
        if (!original || original.deletedAt) throw new Error('Livro não encontrado.');
        const copy = {
          ...original,
          id: newId,
          title: `${String(original.title).slice(0, 150)} (cópia)`,
          createdAt: this.now(),
          updatedAt: this.now(),
          lastOpenedAt: null,
          deletedAt: null,
          deletedBy: null,
        };
        await this.putRaw(db, 'books', copy);
        await this.enqueue(db, 'books', newId, copy);
        const chapterIds = new Map<string, string>();
        const chapters = await db.getAllAsync<RawRecord>(
          'SELECT * FROM chapters WHERE bookId=? AND deletedAt IS NULL ORDER BY position,id',
          id,
        );
        for (const chapter of chapters) {
          const chapterId = this.id();
          chapterIds.set(String(chapter.id), chapterId);
          const record = {
            ...chapter,
            id: chapterId,
            bookId: newId,
            createdAt: this.now(),
            updatedAt: this.now(),
          };
          await this.putRaw(db, 'chapters', record);
          await this.enqueue(db, 'chapters', chapterId, record);
        }
        for (const kind of ['entries', 'recordings'] as const) {
          const rows = await db.getAllAsync<RawRecord>(
            `SELECT * FROM ${tables[kind]} WHERE bookId=? AND deletedAt IS NULL`,
            id,
          );
          for (const row of rows) {
            const record: RawRecord = {
              ...row,
              id: this.id(),
              bookId: newId,
              chapterId: chapterIds.get(String(row.chapterId)) ?? null,
              createdAt: this.now(),
              updatedAt: this.now(),
            };
            if (kind === 'recordings') record.ideaId = null;
            await this.putRaw(db, kind, record);
            await this.enqueue(db, kind, String(record.id), record);
          }
        }
      });
      return newId;
    });
  }
  duplicateChapter(id: string): Promise<string> {
    const newId = this.id();
    return this.queue.run(async () => {
      await this.db.withExclusiveTransactionAsync(async (db) => {
        const original = await this.raw('chapters', id, db);
        if (!original || original.deletedAt) throw new Error('Capítulo não encontrado.');
        const max = await db.getFirstAsync<{ position: number }>(
          'SELECT coalesce(max(position),-1)+1 AS position FROM chapters WHERE bookId=? AND deletedAt IS NULL',
          String(original.bookId),
        );
        const copy = {
          ...original,
          id: newId,
          title: `${String(original.title).slice(0, 150)} (cópia)`,
          position: max?.position ?? 0,
          createdAt: this.now(),
          updatedAt: this.now(),
          deletedAt: null,
          deletedBy: null,
        };
        await this.putRaw(db, 'chapters', copy);
        await this.enqueue(db, 'chapters', newId, copy);
      });
      return newId;
    });
  }
  markBookOpened(id: string): Promise<void> {
    return this.queue.run(async () => {
      await this.db.runAsync('UPDATE books SET lastOpenedAt=? WHERE id=?', this.now(), id);
    });
  }
  saveCursor(id: string, cursor: number): Promise<void> {
    return this.queue.run(async () => {
      await this.db.runAsync('UPDATE chapters SET cursor=? WHERE id=?', Math.max(0, cursor), id);
    });
  }
  saveDraft(draft: Draft): Promise<void> {
    return this.queue.run(async () => {
      const [prefix, entityId] = draft.id.split(':');
      const draftKinds: Record<string, EntityKind> = {
        book: 'books',
        idea: 'ideas',
        chapter: 'chapters',
        entry: 'entries',
        recording: 'recordings',
        'book-settings': 'books',
        settings: 'settings',
      };
      const kind = prefix ? draftKinds[prefix] : undefined;
      const meta =
        kind && entityId
          ? await this.db.getFirstAsync<Meta>(
              'SELECT localVersion,remoteVersion FROM sync_meta WHERE entityType=? AND entityId=?',
              kind,
              entityId,
            )
          : null;
      await this.db.runAsync(
        'INSERT INTO drafts(id,route,data,updatedAt,entityType,entityId,baseVersion) VALUES(?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data,route=excluded.route,updatedAt=excluded.updatedAt',
        draft.id,
        draft.route,
        JSON.stringify(draft.data),
        draft.updatedAt,
        kind ?? null,
        entityId ?? null,
        draft.baseVersion ?? meta?.remoteVersion ?? 0,
      );
    });
  }
  clearDraft(id: string): Promise<void> {
    return this.queue.run(async () => {
      await this.db.runAsync('DELETE FROM drafts WHERE id=?', id);
    });
  }

  remove(kind: EntityKind, id: string): Promise<void> {
    if (kind === 'settings')
      return Promise.reject(new Error('As preferências não podem ser removidas.'));
    return this.queue.run(() =>
      this.db.withExclusiveTransactionAsync(async (db) => {
        const targets: { kind: EntityKind; id: string }[] = [{ kind, id }];
        if (kind === 'books') {
          for (const child of ['chapters', 'entries', 'recordings'] as const) {
            const rows = await db.getAllAsync<{ id: string }>(
              `SELECT id FROM ${tables[child]} WHERE bookId=? AND deletedAt IS NULL`,
              id,
            );
            targets.push(...rows.map((row) => ({ kind: child, id: row.id })));
          }
        }
        for (const target of targets) {
          const previous = await this.raw(target.kind, target.id, db);
          if (!previous || previous.deletedAt) continue;
          await this.version(db, target.kind, target.id, previous, 'trash');
          await db.runAsync(
            `UPDATE ${tables[target.kind]} SET deletedAt=?,deletedBy=?,updatedAt=? WHERE id=?`,
            this.now(),
            id,
            this.now(),
            target.id,
          );
          const removed = await this.raw(target.kind, target.id, db);
          if (removed) await this.enqueue(db, target.kind, target.id, removed);
        }
      }),
    );
  }

  restore(kind: EntityKind, id: string): Promise<void> {
    return this.queue.run(() =>
      this.db.withExclusiveTransactionAsync(async (db) => {
        const targets: { kind: EntityKind; id: string }[] = [{ kind, id }];
        if (kind === 'books') {
          for (const child of ['chapters', 'entries', 'recordings'] as const) {
            const rows = await db.getAllAsync<{ id: string }>(
              `SELECT id FROM ${tables[child]} WHERE deletedBy=?`,
              id,
            );
            targets.push(...rows.map((row) => ({ kind: child, id: row.id })));
          }
        }
        for (const target of targets) {
          const row = await this.raw(target.kind, target.id, db);
          if (!row || !row.deletedAt) continue;
          if (row.bookId) {
            const parent = await this.raw('books', String(row.bookId), db);
            if (!parent || parent.deletedAt)
              throw new Error('Restaure o livro antes deste conteúdo.');
          }
          if (target.kind === 'chapters') {
            const max = await db.getFirstAsync<{ position: number }>(
              'SELECT coalesce(max(position),-1)+1 AS position FROM chapters WHERE bookId=? AND deletedAt IS NULL',
              String(row.bookId),
            );
            await db.runAsync(
              'UPDATE chapters SET position=? WHERE id=?',
              max?.position ?? 0,
              target.id,
            );
          }
          await db.runAsync(
            `UPDATE ${tables[target.kind]} SET deletedAt=NULL,deletedBy=NULL,updatedAt=? WHERE id=?`,
            this.now(),
            target.id,
          );
          const restored = await this.raw(target.kind, target.id, db);
          if (restored) await this.enqueue(db, target.kind, target.id, restored);
        }
      }),
    );
  }

  reorderChapters(bookId: string, ids: string[]): Promise<void> {
    return this.queue.run(() =>
      this.db.withExclusiveTransactionAsync(async (db) => {
        const rows = await db.getAllAsync<{ id: string; position: number }>(
          'SELECT id,position FROM chapters WHERE bookId=? AND deletedAt IS NULL',
          bookId,
        );
        if (
          ids.length !== rows.length ||
          new Set(ids).size !== ids.length ||
          rows.some((row) => !ids.includes(row.id))
        )
          throw new Error('Ordem de capítulos inválida.');
        const offset = Math.max(0, ...rows.map((row) => row.position)) + 1;
        await db.runAsync(
          'UPDATE chapters SET position=position+? WHERE bookId=? AND deletedAt IS NULL',
          offset,
          bookId,
        );
        for (let index = 0; index < ids.length; index++) {
          const id = ids[index]!;
          await db.runAsync(
            'UPDATE chapters SET position=?,updatedAt=? WHERE id=?',
            index,
            this.now(),
            id,
          );
          const raw = await this.raw('chapters', id, db);
          if (raw) await this.enqueue(db, 'chapters', id, raw);
        }
      }),
    );
  }

  convertIdea(ideaId: string, chapter: Chapter): Promise<void> {
    return this.queue.run(() =>
      this.db.withExclusiveTransactionAsync(async (db) => {
        const idea = await this.raw('ideas', ideaId, db);
        if (!idea || idea.deletedAt) throw new Error('Ideia não encontrada.');
        if (idea.chapterId) throw new Error('Esta ideia já está vinculada a um capítulo.');
        await this.putRaw(db, 'chapters', { ...chapter });
        await this.enqueue(db, 'chapters', chapter.id, {
          ...chapter,
          deletedAt: null,
          deletedBy: null,
        });
        await db.runAsync(
          'UPDATE ideas SET bookId=?,chapterId=?,updatedAt=? WHERE id=?',
          chapter.bookId,
          chapter.id,
          this.now(),
          ideaId,
        );
        const updated = await this.raw('ideas', ideaId, db);
        if (updated) await this.enqueue(db, 'ideas', ideaId, updated);
      }),
    );
  }

  async versions(kind: EntityKind, id: string): Promise<DocumentVersion[]> {
    const rows = await this.db.getAllAsync<
      Omit<DocumentVersion, 'protected'> & { protected: number }
    >(
      'SELECT * FROM document_versions WHERE entityType=? AND entityId=? ORDER BY createdAt DESC',
      kind,
      id,
    );
    return rows.map((row) => ({ ...row, protected: row.protected === 1 }));
  }
  restoreVersion(version: DocumentVersion): Promise<void> {
    return this.change(
      version.entityType,
      version.entityId,
      async (db) => {
        const payload = object(version.payload) as RawRecord;
        if (
          version.entityType === 'settings'
            ? version.entityId !== this.ownerId || payload.id !== 1
            : String(payload.id) !== version.entityId
        )
          throw new Error('Versão inválida.');
        const current = await this.raw(version.entityType, version.entityId, db);
        if (!current) throw new Error('Conteúdo não encontrado.');
        const restored: RawRecord = {
          ...current,
          ...payload,
          id: current.id!,
          createdAt: current.createdAt ?? payload.createdAt ?? this.now(),
          deletedAt: current.deletedAt ?? null,
          deletedBy: current.deletedBy ?? null,
          updatedAt: this.now(),
        };
        if (version.entityType === 'chapters') {
          restored.bookId = current.bookId!;
          restored.position = current.position!;
          restored.cursor = current.cursor ?? 0;
        }
        if (version.entityType === 'books') restored.lastOpenedAt = current.lastOpenedAt ?? null;
        await this.putRaw(db, version.entityType, restored);
      },
      'restore',
    );
  }

  async claimOperation(): Promise<SyncOperation | null> {
    let claimed: SyncOperation | null = null;
    await this.queue.run(() =>
      this.db.withExclusiveTransactionAsync(async (db) => {
        const operation = await db.getFirstAsync<SyncOperation>(
          `SELECT current.* FROM sync_operations current WHERE state IN('pending','retry') AND nextAttemptAt<=?
         AND NOT EXISTS(SELECT 1 FROM sync_operations older WHERE older.entityType=current.entityType AND older.entityId=current.entityId AND older.localVersion<current.localVersion AND older.attempts>0)
         AND NOT EXISTS(SELECT 1 FROM sync_conflicts conflict WHERE conflict.entityType=current.entityType AND conflict.entityId=current.entityId AND conflict.resolvedAt IS NULL)
         ORDER BY CASE entityType WHEN 'files' THEN 0 WHEN 'books' THEN 1 WHEN 'chapters' THEN 2 WHEN 'ideas' THEN 3 WHEN 'entries' THEN 4 WHEN 'recordings' THEN 5 WHEN 'settings' THEN 6 ELSE 7 END,createdAt LIMIT 1`,
          this.now(),
        );
        if (!operation) return;
        const meta = await db.getFirstAsync<Meta>(
          'SELECT localVersion,remoteVersion FROM sync_meta WHERE entityType=? AND entityId=?',
          operation.entityType,
          operation.entityId,
        );
        claimed = {
          ...operation,
          baseVersion:
            operation.attempts === 0 ? (meta?.remoteVersion ?? 0) : operation.baseVersion,
          attempts: operation.attempts + 1,
          state: 'inflight',
        };
        await db.runAsync(
          "UPDATE sync_operations SET state='inflight',baseVersion=?,attempts=? WHERE id=?",
          claimed.baseVersion,
          claimed.attempts,
          operation.id,
        );
      }),
    );
    return claimed;
  }
  acknowledge(operation: SyncOperation, remoteVersion: number): Promise<void> {
    return this.queue
      .run(() =>
        this.db.withExclusiveTransactionAsync(async (db) => {
          await db.runAsync(
            'UPDATE sync_meta SET remoteVersion=max(remoteVersion,?) WHERE entityType=? AND entityId=?',
            remoteVersion,
            operation.entityType,
            operation.entityId,
          );
          await db.runAsync(
            'UPDATE drafts SET baseVersion=? WHERE entityType=? AND entityId=? AND baseVersion=?',
            remoteVersion,
            operation.entityType,
            operation.entityId,
            operation.baseVersion,
          );
          await db.runAsync('DELETE FROM sync_operations WHERE id=?', operation.id);
        }),
      )
      .then(() => {
        for (const listener of this.acknowledgements) {
          try {
            listener(operation.entityType, operation.entityId, remoteVersion);
          } catch {
            /* O commit já foi confirmado. */
          }
        }
      });
  }
  retry(operation: SyncOperation): Promise<void> {
    const delay = Math.min(300000, 1000 * 2 ** Math.min(operation.attempts, 8));
    return this.queue.run(async () => {
      await this.db.runAsync(
        "UPDATE sync_operations SET state='retry',nextAttemptAt=? WHERE id=?",
        new Date(Date.parse(this.now()) + delay).toISOString(),
        operation.id,
      );
    });
  }
  recoverOperations(): Promise<void> {
    return this.queue.run(async () => {
      await this.db.runAsync(
        "UPDATE sync_operations SET state='retry',nextAttemptAt=? WHERE state='inflight'",
        this.now(),
      );
    });
  }
  async createConflict(
    operation: SyncOperation,
    remotePayload: RawRecord,
    remoteVersion: number,
  ): Promise<void> {
    await this.queue.run(() =>
      this.db.withExclusiveTransactionAsync(async (db) => {
        remotePayload = await this.incoming(
          operation.entityType,
          operation.entityId,
          remotePayload,
          db,
        );
        const local =
          (await this.raw(operation.entityType, operation.entityId, db)) ??
          (object(operation.payload) as RawRecord);
        await this.version(
          db,
          operation.entityType,
          operation.entityId,
          local,
          'conflict_local',
          true,
        );
        await this.version(
          db,
          operation.entityType,
          operation.entityId,
          remotePayload,
          'conflict_remote',
          true,
        );
        await db.runAsync(
          `INSERT INTO sync_conflicts(id,entityType,entityId,localPayload,remotePayload,remoteVersion,createdAt)
         VALUES(?,?,?,?,?,?,?) ON CONFLICT(entityType,entityId) WHERE resolvedAt IS NULL
         DO UPDATE SET localPayload=excluded.localPayload,remotePayload=excluded.remotePayload,remoteVersion=excluded.remoteVersion`,
          this.id(),
          operation.entityType,
          operation.entityId,
          JSON.stringify(local),
          JSON.stringify(remotePayload),
          remoteVersion,
          this.now(),
        );
        await db.runAsync(
          "UPDATE sync_operations SET state='conflict' WHERE entityType=? AND entityId=?",
          operation.entityType,
          operation.entityId,
        );
      }),
    );
  }
  resolveConflict(
    conflict: SyncConflict,
    choice: 'local' | 'remote',
    merged?: RawRecord,
  ): Promise<void> {
    return this.queue.run(() =>
      this.db.withExclusiveTransactionAsync(async (db) => {
        const fresh = await db.getFirstAsync<SyncConflict>(
          'SELECT * FROM sync_conflicts WHERE id=? AND resolvedAt IS NULL',
          conflict.id,
        );
        if (!fresh || fresh.remoteVersion !== conflict.remoteVersion)
          throw new Error('O conflito foi atualizado. Abra novamente.');
        const current = await this.raw(conflict.entityType, conflict.entityId, db);
        if (current)
          await this.version(
            db,
            conflict.entityType,
            conflict.entityId,
            current,
            'before_resolution',
            true,
          );
        const selected =
          choice === 'remote'
            ? await this.incoming(
                conflict.entityType,
                conflict.entityId,
                object(conflict.remotePayload) as RawRecord,
                db,
              )
            : (merged ?? current);
        if (!selected) throw new Error('Versão local indisponível.');
        if (conflict.entityType !== 'settings' && selected.id !== conflict.entityId)
          throw new Error('Identificador de resolução inválido.');
        await db.runAsync(
          'DELETE FROM sync_operations WHERE entityType=? AND entityId=?',
          conflict.entityType,
          conflict.entityId,
        );
        await db.runAsync(
          'UPDATE sync_meta SET remoteVersion=? WHERE entityType=? AND entityId=?',
          conflict.remoteVersion,
          conflict.entityType,
          conflict.entityId,
        );
        await db.runAsync(
          'UPDATE sync_conflicts SET resolvedAt=? WHERE id=?',
          this.now(),
          conflict.id,
        );
        await this.putRaw(db, conflict.entityType, selected);
        if (choice === 'local')
          await this.enqueue(db, conflict.entityType, conflict.entityId, selected);
      }),
    );
  }

  async pullRecords(
    records: {
      entityType: EntityKind;
      entityId: string;
      data: RawRecord;
      version: number;
      sequence: number;
    }[],
    cursor: number,
  ): Promise<void> {
    await this.queue.run(() =>
      this.db.withExclusiveTransactionAsync(async (db) => {
        const order: EntityKind[] = [
          'settings',
          'files',
          'books',
          'chapters',
          'ideas',
          'entries',
          'recordings',
          'writing_sessions',
        ];
        for (let record of [...records].sort(
          (a, b) => order.indexOf(a.entityType) - order.indexOf(b.entityType),
        )) {
          if (!isEntityKind(record.entityType)) throw new Error('Tipo remoto não suportado.');
          if (record.entityType !== 'settings' && record.data.id !== record.entityId)
            throw new Error('Identificador remoto inválido.');
          record = {
            ...record,
            data: await this.incoming(record.entityType, record.entityId, record.data, db),
          };
          const meta = await db.getFirstAsync<Meta>(
            'SELECT localVersion,remoteVersion FROM sync_meta WHERE entityType=? AND entityId=?',
            record.entityType,
            record.entityId,
          );
          if (meta && record.version <= meta.remoteVersion) continue;
          const pending = await db.getFirstAsync<{ id: string }>(
            'SELECT id FROM sync_operations WHERE entityType=? AND entityId=?',
            record.entityType,
            record.entityId,
          );
          const draft = await db.getFirstAsync<{ id: string }>(
            'SELECT id FROM drafts WHERE entityType=? AND entityId=?',
            record.entityType,
            record.entityId,
          );
          if (pending || draft) {
            const local = await this.raw(record.entityType, record.entityId, db);
            if (local) {
              await this.version(
                db,
                record.entityType,
                record.entityId,
                local,
                'conflict_local',
                true,
              );
              await this.version(
                db,
                record.entityType,
                record.entityId,
                record.data,
                'conflict_remote',
                true,
              );
              await db.runAsync(
                `INSERT INTO sync_conflicts(id,entityType,entityId,localPayload,remotePayload,remoteVersion,createdAt)
              VALUES(?,?,?,?,?,?,?) ON CONFLICT(entityType,entityId) WHERE resolvedAt IS NULL DO UPDATE SET remotePayload=excluded.remotePayload,remoteVersion=excluded.remoteVersion`,
                this.id(),
                record.entityType,
                record.entityId,
                JSON.stringify(local),
                JSON.stringify(record.data),
                record.version,
                this.now(),
              );
              await db.runAsync(
                "UPDATE sync_operations SET state='conflict' WHERE entityType=? AND entityId=?",
                record.entityType,
                record.entityId,
              );
            }
          } else {
            await this.putRaw(db, record.entityType, record.data);
            await db.runAsync(
              `INSERT INTO sync_meta(entityType,entityId,localVersion,remoteVersion) VALUES(?,?,?,?)
            ON CONFLICT(entityType,entityId) DO UPDATE SET remoteVersion=excluded.remoteVersion,localVersion=excluded.localVersion`,
              record.entityType,
              record.entityId,
              record.version,
              record.version,
            );
          }
        }
        await db.runAsync('UPDATE sync_state SET cursor=? WHERE id=1', cursor);
      }),
    );
  }
  async syncCursor(): Promise<number> {
    return (
      (await this.db.getFirstAsync<{ cursor: number }>('SELECT cursor FROM sync_state WHERE id=1'))
        ?.cursor ?? 0
    );
  }
  async exportRaw(): Promise<Record<string, RawRecord[]>> {
    const output: Record<string, RawRecord[]> = {};
    for (const kind of kinds)
      output[kind] = await this.db.getAllAsync<RawRecord>(`SELECT * FROM ${tables[kind]}`);
    output.document_versions = await this.db.getAllAsync<RawRecord>(
      'SELECT * FROM document_versions',
    );
    output.drafts = await this.db.getAllAsync<RawRecord>('SELECT * FROM drafts');
    output.sync_conflicts = await this.db.getAllAsync<RawRecord>('SELECT * FROM sync_conflicts');
    return output;
  }
}
