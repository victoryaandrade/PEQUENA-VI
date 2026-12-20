import { test } from 'node:test';
import assert from 'node:assert/strict';
import { StudioRepository } from '../src/features/workspace/studioRepository.ts';
import { defaultBookSettings, defaultStudioPreferences } from '../src/shared/types/studio.ts';
import { databaseForUser } from '../src/core/database/scope.ts';
import { testDatabase } from './helpers/sqlite.mjs';

const stamp = '2026-12-18T10:00:00.000Z';
const book = {
  id: 'book',
  title: 'Livro de teste',
  synopsis: '',
  color: 'clay',
  status: 'writing',
  favorite: false,
  targetWords: 1000,
  deadline: '',
  lastOpenedAt: null,
  settings: defaultBookSettings,
  createdAt: stamp,
  updatedAt: stamp,
};
const chapter = {
  id: 'chapter',
  bookId: 'book',
  title: 'Primeiro',
  html: '<p>Texto.</p>',
  text: 'Texto.',
  position: 0,
  status: 'writing',
  notes: '',
  cursor: 2,
  createdAt: stamp,
  updatedAt: stamp,
};
const idea = {
  id: 'idea',
  title: 'Ideia',
  body: 'Ideia independente',
  favorite: false,
  category: 'Cenas',
  tags: ['mar'],
  bookId: null,
  chapterId: null,
  createdAt: stamp,
  updatedAt: stamp,
};

test('chapter editor advances its base only for own acknowledgements and preserves a later remote edit', async () => {
  const { db, adapter } = await testDatabase();
  try {
    const repository = new StudioRepository(adapter);
    await repository.saveBook(book);
    await repository.saveChapter(chapter);
    let base = 0;
    const unsubscribe = repository.onAcknowledged((kind, id, version) => {
      if (kind === 'chapters' && id === chapter.id) base = version;
    });
    let operation;
    while ((operation = await repository.claimOperation()))
      await repository.acknowledge(operation, 1);
    assert.equal(base, 1);
    const raw = (await repository.exportRaw()).chapters[0];
    await repository.pullRecords(
      [
        {
          entityType: 'chapters',
          entityId: chapter.id,
          data: {
            ...raw,
            html: '<p>Texto remoto mais recente.</p>',
            text: 'Texto remoto mais recente.',
          },
          version: 2,
          sequence: 2,
        },
      ],
      2,
    );
    assert.equal(base, 1);
    await repository.saveDraft({
      id: `chapter:${chapter.id}`,
      route: `/capitulo/${chapter.id}`,
      data: { title: chapter.title, html: '<p>Escrita da tela antiga.</p>', notes: '' },
      updatedAt: stamp,
      baseVersion: base,
    });
    await repository.saveChapter(
      { ...chapter, html: '<p>Escrita da tela antiga.</p>', text: 'Escrita da tela antiga.' },
      'autosave',
      `chapter:${chapter.id}`,
    );
    const conflict = (await repository.load()).conflicts[0];
    assert.equal(JSON.parse(conflict.remotePayload).text, 'Texto remoto mais recente.');
    assert.equal(JSON.parse(conflict.localPayload).text, 'Escrita da tela antiga.');
    unsubscribe();
  } finally {
    db.close();
  }
});

test('studio persists rich metadata, chapters, drafts and preferences without resetting v1 data', async () => {
  const { db, adapter } = await testDatabase();
  try {
    const repository = new StudioRepository(adapter);
    await repository.saveBook(book);
    await repository.saveChapter(chapter);
    await repository.saveIdea(idea);
    await repository.saveDraft({
      id: 'draft',
      route: '/ideia/nova',
      data: { body: 'Texto ainda não confirmado' },
      updatedAt: stamp,
    });
    await repository.savePreferences({
      ...defaultStudioPreferences,
      name: 'Nome de teste',
      theme: 'dark',
    });
    const snapshot = await repository.load();
    assert.equal(snapshot.books[0].targetWords, 1000);
    assert.equal(snapshot.chapters[0].html, '<p>Texto.</p>');
    assert.equal(snapshot.ideas[0].category, 'Cenas');
    assert.equal(snapshot.drafts[0].data.body, 'Texto ainda não confirmado');
    assert.equal(snapshot.preferences.theme, 'dark');
    assert.equal(snapshot.pendingSync, 5);
    assert.equal((await new StudioRepository(adapter).load()).drafts[0].id, 'draft');
  } finally {
    db.close();
  }
});

test('writes and outbox are atomic when a relationship is invalid', async () => {
  const { db, adapter } = await testDatabase();
  try {
    const repository = new StudioRepository(adapter);
    await assert.rejects(repository.saveChapter(chapter));
    assert.equal((await repository.load()).chapters.length, 0);
    assert.equal((await repository.load()).pendingSync, 0);
    await repository.saveBook(book);
    await repository.saveChapter(chapter);
    await repository.saveBook({ ...book, id: 'other-book' });
    await assert.rejects(
      repository.saveIdea({ ...idea, bookId: 'other-book', chapterId: chapter.id }),
    );
    assert.equal((await repository.load()).ideas.length, 0);
  } finally {
    db.close();
  }
});

test('chapter reordering rejects foreign ids and maintains unique positions', async () => {
  const { db, adapter } = await testDatabase();
  try {
    const repository = new StudioRepository(adapter);
    await repository.saveBook(book);
    await repository.saveChapter(chapter);
    await repository.saveChapter({ ...chapter, id: 'second', title: 'Segundo', position: 1 });
    await repository.reorderChapters(book.id, ['second', 'chapter']);
    assert.deepEqual(
      (await repository.load()).chapters.map((row) => row.id),
      ['second', 'chapter'],
    );
    await assert.rejects(repository.reorderChapters(book.id, ['second', 'foreign']));
    assert.deepEqual(
      (await repository.load()).chapters.map((row) => row.position),
      [0, 1],
    );
  } finally {
    db.close();
  }
});

test('book trash and restore preserve children, while previously deleted chapters stay in trash', async () => {
  const { db, adapter } = await testDatabase();
  try {
    const repository = new StudioRepository(adapter);
    await repository.saveBook(book);
    await repository.saveChapter(chapter);
    await repository.saveChapter({ ...chapter, id: 'previously-deleted', position: 1 });
    await repository.remove('chapters', 'previously-deleted');
    await repository.remove('books', book.id);
    assert.equal((await repository.load()).books.length, 0);
    assert.equal((await repository.load()).chapters.length, 0);
    await repository.restore('books', book.id);
    const snapshot = await repository.load();
    assert.equal(snapshot.books.length, 1);
    assert.deepEqual(
      snapshot.chapters.map((row) => row.id),
      ['chapter'],
    );
    assert.equal(
      snapshot.trash.some((row) => row.id === 'previously-deleted'),
      true,
    );
  } finally {
    db.close();
  }
});

test('idea conversion is transactional and refuses accidental duplicate conversion', async () => {
  const { db, adapter } = await testDatabase();
  try {
    const repository = new StudioRepository(adapter);
    await repository.saveBook(book);
    await repository.saveIdea(idea);
    await repository.convertIdea(idea.id, chapter);
    assert.equal((await repository.load()).ideas[0].chapterId, chapter.id);
    await assert.rejects(
      repository.convertIdea(idea.id, { ...chapter, id: 'duplicate', position: 1 }),
    );
    assert.equal((await repository.load()).chapters.length, 1);
  } finally {
    db.close();
  }
});

test('outbox coalesces only unattempted changes and preserves ambiguous retry identity', async () => {
  const { db, adapter } = await testDatabase();
  try {
    const repository = new StudioRepository(adapter);
    await repository.saveBook(book);
    await repository.saveBook({ ...book, title: 'Segunda versão' });
    assert.equal((await repository.load()).pendingSync, 1);
    const first = await repository.claimOperation();
    assert.ok(first);
    await repository.saveBook({ ...book, title: 'Terceira versão' });
    assert.equal((await repository.load()).pendingSync, 2);
    await repository.recoverOperations();
    const repeated = await repository.claimOperation();
    assert.equal(repeated.id, first.id);
    assert.equal(repeated.payload, first.payload);
    await repository.acknowledge(repeated, 1);
    const next = await repository.claimOperation();
    assert.equal(next.baseVersion, 1);
    assert.equal(JSON.parse(next.payload).title, 'Terceira versão');
  } finally {
    db.close();
  }
});

test('conflicts preserve local and remote snapshots and require explicit resolution', async () => {
  const { db, adapter } = await testDatabase();
  try {
    const repository = new StudioRepository(adapter);
    await repository.saveBook(book);
    const operation = await repository.claimOperation();
    const remote = { ...JSON.parse(operation.payload), title: 'Versão de outro dispositivo' };
    await repository.createConflict(operation, remote, 3);
    let snapshot = await repository.load();
    assert.equal(snapshot.books[0].title, book.title);
    assert.equal(snapshot.conflicts.length, 1);
    assert.equal(await repository.claimOperation(), null);
    assert.equal(
      (await repository.versions('books', book.id)).filter((row) => row.protected).length,
      2,
    );
    await repository.resolveConflict(snapshot.conflicts[0], 'remote');
    snapshot = await repository.load();
    assert.equal(snapshot.books[0].title, 'Versão de outro dispositivo');
    assert.equal(snapshot.pendingSync, 0);
    assert.equal(snapshot.conflicts.length, 0);
  } finally {
    db.close();
  }
});

test('different accounts use different databases and never expose each other records', async () => {
  const first = await testDatabase();
  const second = await testDatabase();
  try {
    const userA = '11111111-1111-4111-8111-111111111111';
    const userB = '22222222-2222-4222-8222-222222222222';
    assert.notEqual(databaseForUser(userA), databaseForUser(userB));
    assert.equal(databaseForUser(null), 'escreva-local-v1.db');
    assert.throws(() => databaseForUser('../other'));
    await new StudioRepository(first.adapter, { ownerId: userA }).saveBook(book);
    assert.equal(
      (await new StudioRepository(second.adapter, { ownerId: userB }).load()).books.length,
      0,
    );
  } finally {
    first.db.close();
    second.db.close();
  }
});

test('a draft is cleared atomically with the confirmed document, never on a failed save', async () => {
  const { db, adapter } = await testDatabase();
  try {
    const repository = new StudioRepository(adapter);
    await repository.saveDraft({
      id: 'book:new',
      route: '/novo-livro',
      data: { title: 'Rascunho importante' },
      updatedAt: stamp,
    });
    await assert.rejects(repository.saveBook({ ...book, title: '' }, 'book:new'));
    assert.equal((await repository.load()).drafts.length, 1);
    await repository.saveBook(book, 'book:new');
    assert.equal((await repository.load()).drafts.length, 0);
    assert.equal((await repository.load()).books[0].title, book.title);
  } finally {
    db.close();
  }
});

test('a remote change cannot silently overwrite a document with an open local draft', async () => {
  const { db, adapter } = await testDatabase();
  try {
    const repository = new StudioRepository(adapter);
    await repository.saveBook(book);
    const own = await repository.claimOperation();
    await repository.acknowledge(own, 1);
    await repository.saveDraft({
      id: 'book:book',
      route: '/livro/book',
      data: { title: 'Texto em edição' },
      updatedAt: stamp,
      baseVersion: 1,
    });
    const remote = { ...JSON.parse(own.payload), title: 'Alteração remota' };
    await repository.pullRecords(
      [{ entityType: 'books', entityId: 'book', data: remote, version: 2, sequence: 2 }],
      2,
    );
    let snapshot = await repository.load();
    assert.equal(snapshot.books[0].title, book.title);
    assert.equal(snapshot.drafts[0].data.title, 'Texto em edição');
    assert.equal(snapshot.conflicts.length, 1);
    await repository.saveBook({ ...book, title: 'Texto em edição' }, 'book:book');
    snapshot = await repository.load();
    assert.equal(JSON.parse(snapshot.conflicts[0].localPayload).title, 'Texto em edição');
    assert.equal(await repository.claimOperation(), null);
  } finally {
    db.close();
  }
});

test('a stale form still creates a conflict if its first draft write follows the remote pull', async () => {
  const { db, adapter } = await testDatabase();
  try {
    const repository = new StudioRepository(adapter);
    await repository.saveBook(book);
    const own = await repository.claimOperation();
    await repository.acknowledge(own, 1);
    await repository.pullRecords(
      [
        {
          entityType: 'books',
          entityId: 'book',
          data: { ...JSON.parse(own.payload), title: 'Título remoto' },
          version: 2,
          sequence: 2,
        },
      ],
      2,
    );
    await repository.saveDraft({
      id: 'book:book',
      route: '/livro/book',
      data: { title: 'Título local' },
      updatedAt: stamp,
      baseVersion: 1,
    });
    await repository.saveBook({ ...book, title: 'Título local' }, 'book:book');
    const snapshot = await repository.load();
    assert.equal(snapshot.conflicts.length, 1);
    assert.equal(JSON.parse(snapshot.conflicts[0].remotePayload).title, 'Título remoto');
    assert.equal(JSON.parse(snapshot.conflicts[0].localPayload).title, 'Título local');
  } finally {
    db.close();
  }
});
