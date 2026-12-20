import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { createSecureStorage } from '../src/features/auth/secureStorage.ts';

test('session storage keeps large Unicode sessions entirely in secure chunks and reads the newest concurrent write', async () => {
  const values = new Map();
  let id = 0;
  const storage = createSecureStorage(
    {
      async getItemAsync(key) {
        return values.get(key) ?? null;
      },
      async setItemAsync(key, value) {
        assert.ok(Buffer.byteLength(value) <= 1400);
        values.set(key, value);
      },
      async deleteItemAsync(key) {
        values.delete(key);
      },
    },
    () => `generation-${++id}`,
  );
  const session = JSON.stringify({
    access_token: 'a'.repeat(3000),
    refresh_token: 'b'.repeat(2000),
    user: { name: 'Ação 🌊'.repeat(1000) },
  });
  await storage.setItem('session', session);
  assert.equal(await storage.getItem('session'), session);
  await Promise.all([
    storage.setItem('session', 'anterior'),
    storage.setItem('session', 'mais recente'),
  ]);
  assert.equal(await storage.getItem('session'), 'mais recente');
  await storage.removeItem('session');
  assert.equal(await storage.getItem('session'), null);
  assert.equal(values.size, 0);
});

test('failed session replacement leaves the previous complete session readable', async () => {
  const values = new Map();
  let id = 0,
    fail = false;
  const storage = createSecureStorage(
    {
      async getItemAsync(key) {
        return values.get(key) ?? null;
      },
      async setItemAsync(key, value) {
        if (fail && key.endsWith('.1')) throw new Error('native storage failed');
        values.set(key, value);
      },
      async deleteItemAsync(key) {
        values.delete(key);
      },
    },
    () => `generation-${++id}`,
  );
  await storage.setItem('session', 'sessão confirmada');
  fail = true;
  await assert.rejects(storage.setItem('session', 'x'.repeat(4000)));
  assert.equal(await storage.getItem('session'), 'sessão confirmada');
});
