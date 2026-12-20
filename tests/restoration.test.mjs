import { test } from 'node:test';
import assert from 'node:assert/strict';
import { StudioRepository } from '../src/features/workspace/studioRepository.ts';
import { defaultBookSettings, defaultStudioPreferences } from '../src/shared/types/studio.ts';
import { testDatabase } from './helpers/sqlite.mjs';

test('settings history resolves the account key to the singleton row without accepting a foreign account', async () => {
  const { db, adapter } = await testDatabase();
  try {
    const repository = new StudioRepository(adapter);
    await repository.savePreferences({ ...defaultStudioPreferences, theme: 'light' });
    const operation = await repository.claimOperation();
    const remote = {
      ...JSON.parse(operation.payload),
      theme: 'dark',
      details: JSON.stringify({ ...defaultStudioPreferences, theme: 'dark' }),
    };
    await repository.createConflict(operation, remote, 1);
    const version = (await repository.versions('settings', repository.ownerId)).find(
      (item) => JSON.parse(item.payload).theme === 'dark',
    );
    await repository.restoreVersion(version);
    assert.equal((await repository.load()).preferences.theme, 'dark');
    await assert.rejects(repository.restoreVersion({ ...version, entityId: 'foreign-account' }));
  } finally {
    db.close();
  }
});

test('restoring chapter text preserves its current order and keeps the replaced text in history', async () => {
  const { db, adapter } = await testDatabase();
  try {
    let clock = Date.parse('2026-12-19T10:00:00Z');
    const now = () => new Date((clock += 10000)).toISOString();
    const repository = new StudioRepository(adapter, { now });
    const stamp = now();
    await repository.saveBook({
      id: 'book',
      title: 'Livro',
      synopsis: '',
      color: 'clay',
      status: 'writing',
      favorite: false,
      targetWords: 0,
      deadline: '',
      lastOpenedAt: null,
      settings: defaultBookSettings,
      createdAt: stamp,
      updatedAt: stamp,
    });
    const chapter = {
      id: 'chapter',
      bookId: 'book',
      title: 'Capítulo',
      html: '<p>Texto original.</p>',
      text: 'Texto original.',
      position: 0,
      status: 'writing',
      notes: '',
      cursor: 0,
      createdAt: stamp,
      updatedAt: stamp,
    };
    await repository.saveChapter(chapter);
    await repository.saveChapter({
      ...chapter,
      id: 'second',
      title: 'Outro capítulo',
      position: 1,
    });
    await repository.saveChapter({
      ...chapter,
      html: '<p>Texto mais recente.</p>',
      text: 'Texto mais recente.',
    });
    const version = (await repository.versions('chapters', chapter.id))[0];
    await repository.reorderChapters('book', ['second', 'chapter']);
    await repository.restoreVersion(version);
    const snapshot = await repository.load();
    assert.deepEqual(
      snapshot.chapters.map((item) => item.id),
      ['second', 'chapter'],
    );
    assert.equal(snapshot.chapters[1].text, 'Texto original.');
    assert.ok(
      (await repository.versions('chapters', chapter.id)).some(
        (item) => JSON.parse(item.payload).text === 'Texto mais recente.',
      ),
    );
  } finally {
    db.close();
  }
});
