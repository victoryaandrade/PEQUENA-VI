import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCallbackHandler } from '../src/features/auth/callback.ts';

test('confirmation/recovery survives concurrent effects and a navigation remount without consuming PKCE twice', async () => {
  let calls = 0,
    release;
  const client = {
    auth: {
      async exchangeCodeForSession(code) {
        calls++;
        assert.equal(code, 'test-code');
        await new Promise((resolve) => {
          release = resolve;
        });
        return { error: null };
      },
    },
  };
  const consume = createCallbackHandler();
  const url = 'escreva://auth/callback?code=test-code';
  const first = consume(client, url),
    remounted = consume(client, url);
  await Promise.resolve();
  assert.equal(calls, 1);
  release();
  await Promise.all([first, remounted]);
  await consume(client, url);
  assert.equal(calls, 1);
  consume.clear(client);
  const afterLogout = consume(client, url);
  await Promise.resolve();
  release();
  await afterLogout;
  assert.equal(calls, 2);
});

test('failed exchange can retry and malformed links never reach Auth', async () => {
  let calls = 0;
  const client = {
    auth: {
      async exchangeCodeForSession() {
        calls++;
        return { error: calls === 1 ? { message: 'network error' } : null };
      },
    },
  };
  const consume = createCallbackHandler();
  await assert.rejects(consume(client, 'escreva://auth/callback?code=retry'));
  await consume(client, 'escreva://auth/callback?code=retry');
  assert.equal(calls, 2);
  await assert.rejects(consume(client, 'escreva://auth/callback?error=expired'));
  await assert.rejects(consume(client, 'invalid url'));
  assert.equal(calls, 2);
});

test('callback cache expires and does not mix different Supabase clients', async () => {
  let clock = 0,
    calls = 0;
  const auth = {
    async exchangeCodeForSession() {
      calls++;
      return { error: null };
    },
  };
  const consume = createCallbackHandler(() => clock);
  const client = { auth };
  await consume(client, 'escreva://auth/callback?code=same');
  await consume({ auth }, 'escreva://auth/callback?code=same');
  clock = 300001;
  await consume(client, 'escreva://auth/callback?code=same');
  assert.equal(calls, 3);
});
