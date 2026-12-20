import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DurableWriter } from '../src/core/database/DurableWriter.ts';

test('autosave serializes writes and commits the newest text last', async () => {
  let finishFirst;
  const saved = [];
  const writer = new DurableWriter(async (value) => {
    if (!saved.length)
      await new Promise((resolve) => {
        finishFirst = resolve;
      });
    saved.push(value);
  });
  const first = writer.submit('primeiro');
  void writer.submit('segundo');
  void writer.submit('último texto');
  finishFirst();
  await first;
  await writer.flush();
  assert.deepEqual(saved, ['primeiro', 'último texto']);
  assert.equal(writer.getSnapshot().pending, false);
});

test('autosave retains the unsaved snapshot after failure and can retry', async () => {
  let fail = true;
  let stored = '';
  const writer = new DurableWriter(async (value) => {
    if (fail) throw new Error('disk full');
    stored = value;
  });
  await assert.rejects(writer.submit('texto preservado'));
  assert.equal(writer.getSnapshot().failed, true);
  assert.equal(writer.getSnapshot().pending, true);
  fail = false;
  await writer.flush();
  assert.equal(stored, 'texto preservado');
  assert.equal(writer.getSnapshot().pending, false);
});
