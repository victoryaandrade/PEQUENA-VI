import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { Buffer } from 'node:buffer';
import { createAuthClient } from '../src/features/auth/createClient.ts';
import { createSecureStorage } from '../src/features/auth/secureStorage.ts';
import { consumeAuthCallback } from '../src/features/auth/callback.ts';
import { StudioRepository } from '../src/features/workspace/studioRepository.ts';
import { SyncEngine } from '../src/features/sync/SyncEngine.ts';
import {
  createRemoteTransport,
  downloadRemoteBytes,
  privateFileLocation,
} from '../src/features/sync/remoteTransport.ts';
import { defaultBookSettings } from '../src/shared/types/studio.ts';
import { migrateDatabase } from '../src/core/database/migrate.ts';
import { sqliteAdapter } from '../tests/helpers/sqlite.mjs';

// Execução remota é opt-in: nunca usa contas inventadas, chaves administrativas
// ou senhas fixas. O responsável fornece os e-mails de teste sob seu controle.
if (!process.argv.includes('--signup')) {
  console.log(
    'Teste autenticado não iniciado. Consulte docs/SUPABASE.md, seção Teste autenticado no projeto real.',
  );
  process.exit(0);
}
const root = new URL('../', import.meta.url);
const config = JSON.parse(
  await readFile(new URL('.expo/supabase-integration.json', root), 'utf8').catch(() => {
    throw new Error(
      'Crie .expo/supabase-integration.json com {"emails":["EMAIL_A","EMAIL_B"]}. Não informe senhas.',
    );
  }),
);
assert.ok(
  Array.isArray(config.emails) &&
    config.emails.length === 2 &&
    config.emails.every(
      (value) => typeof value === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value),
    ) &&
    config.emails[0] !== config.emails[1],
  'Informe dois e-mails de teste diferentes e sob seu controle.',
);
const env = Object.fromEntries(
  (await readFile(new URL('.env.local', root), 'utf8'))
    .split(/\r?\n/)
    .map((line) => /^([A-Z_]+)=(.*)$/.exec(line))
    .filter(Boolean)
    .map((match) => [match[1], match[2].trim()]),
);
const url = env.EXPO_PUBLIC_SUPABASE_URL,
  key = env.EXPO_PUBLIC_SUPABASE_KEY || env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
assert.ok(url && key, 'Configure .env.local.');
const runId = randomUUID();
const folder = new URL(`.expo/integration/${runId}/`, root);
await mkdir(folder, { recursive: true });
const report = {
  runId,
  startedAt: new Date().toISOString(),
  project: new URL(url).hostname,
  passed: [],
  blocked: [],
  failed: [],
  users: [],
};
const clients = [],
  databases = [],
  uploaded = [],
  flows = new Map();
function clientFor(storage) {
  const client = createAuthClient(url, key, storage);
  client.auth.stopAutoRefresh();
  clients.push(client);
  return client;
}
function memoryStore() {
  const values = new Map();
  return createSecureStorage(
    {
      async getItemAsync(name) {
        return values.get(name) ?? null;
      },
      async setItemAsync(name, value) {
        values.set(name, value);
      },
      async deleteItemAsync(name) {
        values.delete(name);
      },
    },
    randomUUID,
  );
}
function diagnostic(error) {
  return String(
    error?.code || error?.statusCode || error?.status || error?.message || 'unknown',
  ).slice(0, 200);
}
function requireSuccess(result) {
  if (result.error) throw result.error;
  return result.data;
}
async function verify(label, action) {
  try {
    await action();
    report.passed.push(label);
    console.log(`APROVADO: ${label}`);
    return true;
  } catch (error) {
    report.failed.push({ label, reason: diagnostic(error) });
    console.log(`FALHOU: ${label} (${diagnostic(error)})`);
    return false;
  }
}
const server = createServer((request, response) => {
  void (async () => {
    const target = new URL(request.url ?? '/', 'http://127.0.0.1:8787');
    const id = /^\/auth\/callback\/([0-9a-f-]{36})$/.exec(target.pathname)?.[1];
    const flow = id ? flows.get(id) : undefined;
    response.setHeader('Cache-Control', 'no-store');
    response.setHeader('Content-Type', 'text/plain; charset=utf-8');
    if (!flow || request.method !== 'GET') {
      response.writeHead(404);
      response.end('Este retorno não está ativo. Volte ao teste no terminal.');
      return;
    }
    try {
      await consumeAuthCallback(flow.client, target.href);
      const session = requireSuccess(await flow.client.auth.getSession()).session;
      assert.ok(session);
      flow.resolve(session);
      flows.delete(id);
      clearTimeout(flow.timer);
      response.end('Confirmação concluída. Pode voltar ao teste do Pequena Vi.');
    } catch (error) {
      flow.reject(error);
      flows.delete(id);
      clearTimeout(flow.timer);
      response.writeHead(400);
      response.end('Não foi possível confirmar este link. Consulte o teste no terminal.');
    }
  })().catch(() => {
    if (!response.headersSent) response.writeHead(500);
    response.end('O teste não conseguiu concluir este retorno.');
  });
});
await new Promise((resolve, reject) => {
  server.once('error', reject);
  server.listen(8787, '127.0.0.1', resolve);
});

async function emailFlow(client, label, send) {
  const id = randomUUID();
  let resolveFlow, rejectFlow;
  const finished = new Promise((resolve, reject) => {
    resolveFlow = resolve;
    rejectFlow = reject;
  });
  // Aguardar antes do envio evita perder um retorno que chega muito rápido.
  const timer = setTimeout(() => {
    flows.delete(id);
    rejectFlow(
      new Error(
        'Confirmação não recebida em 15 minutos. Confira o redirect e abra o e-mail neste computador.',
      ),
    );
  }, 15 * 60000);
  flows.set(id, { client, resolve: resolveFlow, reject: rejectFlow, timer });
  try {
    const result = await send(`http://127.0.0.1:8787/auth/callback/${id}`);
    if (result?.error) throw result.error;
    if (result?.data?.user?.identities?.length === 0)
      throw new Error('O e-mail já tem cadastro; nenhuma conta existente será alterada.');
    if (result?.data?.session) {
      resolveFlow(result.data.session);
    } else
      console.log(
        `AGUARDANDO E-MAIL: ${label}. Abra o link no navegador deste computador; não cole códigos no chat.`,
      );
    return await finished;
  } finally {
    clearTimeout(timer);
    flows.delete(id);
  }
}
function pcmWav() {
  const bytes = Buffer.alloc(44 + 320);
  bytes.write('RIFF');
  bytes.writeUInt32LE(bytes.length - 8, 4);
  bytes.write('WAVEfmt ', 8);
  bytes.writeUInt32LE(16, 16);
  bytes.writeUInt16LE(1, 20);
  bytes.writeUInt16LE(1, 22);
  bytes.writeUInt32LE(16000, 24);
  bytes.writeUInt32LE(32000, 28);
  bytes.writeUInt16LE(2, 32);
  bytes.writeUInt16LE(16, 34);
  bytes.write('data', 36);
  bytes.writeUInt32LE(320, 40);
  return new Uint8Array(bytes);
}
async function device(account, label) {
  const db = new DatabaseSync(fileURLToPath(new URL(`${label}.db`, folder)));
  databases.push(db);
  const adapter = sqliteAdapter(db);
  await migrateDatabase(adapter);
  const repository = new StudioRepository(adapter, {
    ownerId: account.userId,
    createId: randomUUID,
  });
  const assets = new Map();
  const transport = createRemoteTransport(account.client, repository, {
    async read(ownerId, uri) {
      assert.equal(ownerId, account.userId);
      assert.ok(assets.has(uri));
      return assets.get(uri);
    },
  });
  return { repository, assets, engine: new SyncEngine(repository, transport) };
}

try {
  const clockProbe = await fetch(`${url}/auth/v1/settings`, {
    headers: { apikey: key },
    signal: AbortSignal.timeout(20000),
  });
  assert.ok(clockProbe.ok, 'O projeto não respondeu à chave pública.');
  const serverTime = Date.parse(clockProbe.headers.get('date') ?? '') || Date.now();
  report.registrationFloor = new Date(serverTime - 5000).toISOString();
  const belongsToRun = (user) =>
    user?.user_metadata?.integration_run === runId &&
    Date.parse(user.created_at) >= Date.parse(report.registrationFloor);
  const accounts = [];
  for (const [index, email] of config.emails.entries()) {
    const label = index === 0 ? 'conta A' : 'conta B';
    const storage = memoryStore(),
      client = clientFor(storage),
      password = `${randomUUID()}-Aa1!`;
    try {
      const session = await emailFlow(client, `confirmar ${label}`, async (redirect) => {
        const result = await client.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: redirect,
            data: { integration_run: runId, display_name: `Teste de integração ${index + 1}` },
          },
        });
        if (
          belongsToRun(result.data.user) &&
          result.data.user.identities?.length !== 0 &&
          !report.users.includes(result.data.user.id)
        )
          report.users.push(result.data.user.id);
        return result;
      });
      const userId = session.user.id;
      assert.equal(
        session.user.user_metadata.integration_run,
        runId,
        'Recusado: conta não pertence a esta execução.',
      );
      assert.ok(belongsToRun(session.user), 'Recusado: conta anterior a esta execução.');
      if (!report.users.includes(userId)) report.users.push(userId);
      report.passed.push(`Cadastro e confirmação: ${label}`);
      console.log(`APROVADO: Cadastro e confirmação da ${label}`);
      const account = { client, storage, email, password, userId };
      await verify(`Login com senha: ${label}`, async () => {
        requireSuccess(await client.auth.signOut({ scope: 'local' }));
        const login = requireSuccess(await client.auth.signInWithPassword({ email, password }));
        assert.equal(login.user.id, userId);
      });
      await verify(`Sessão reaberta e refresh: ${label}`, async () => {
        account.client = clientFor(storage);
        const restored = requireSuccess(await account.client.auth.getSession()).session;
        assert.equal(restored?.user.id, userId);
        assert.equal(requireSuccess(await account.client.auth.getUser()).user.id, userId);
        assert.equal(
          requireSuccess(await account.client.auth.refreshSession()).session?.user.id,
          userId,
        );
      });
      accounts.push(account);
    } catch (error) {
      report.blocked.push({ label: `Cadastro/Confirmação: ${label}`, reason: diagnostic(error) });
      console.log(
        `BLOQUEADO: ${label} (${diagnostic(error)}). Confira SMTP, limite de e-mails e redirects.`,
      );
    }
  }
  const a = accounts[0],
    b = accounts[1];
  if (a) {
    const first = await device(a, 'device-a1'),
      second = await device(a, 'device-a2');
    const now = new Date().toISOString(),
      bookId = randomUUID(),
      chapterId = randomUUID();
    const imageId = randomUUID(),
      audioId = randomUUID();
    const image = new Uint8Array(
      Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/lV8AAAAASUVORK5CYII=',
        'base64',
      ),
    );
    const assets = [
      { id: imageId, bytes: image, mime: 'image/png' },
      { id: audioId, bytes: pcmWav(), mime: 'audio/wav' },
    ];
    const book = {
      id: bookId,
      title: `Teste de integração ${runId}`,
      synopsis: 'Conteúdo de teste temporário.',
      color: 'clay',
      status: 'writing',
      favorite: false,
      targetWords: 100,
      deadline: '',
      lastOpenedAt: null,
      settings: { ...defaultBookSettings, coverFileId: imageId },
      createdAt: now,
      updatedAt: now,
    };
    const chapter = {
      id: chapterId,
      bookId,
      title: 'Capítulo de teste',
      html: '<p>Conteúdo de teste.</p>',
      text: 'Conteúdo de teste.',
      position: 0,
      status: 'writing',
      notes: '',
      cursor: 0,
      createdAt: now,
      updatedAt: now,
    };
    await verify('SQLite → Supabase: livros, capítulos, imagem e áudio', async () => {
      for (const asset of assets) {
        const localUri = `fixture:${runId}/${asset.id}`;
        first.assets.set(localUri, asset.bytes);
        await first.repository.saveFile({
          id: asset.id,
          localUri,
          name: `Teste.${asset.mime.startsWith('image') ? 'png' : 'wav'}`,
          mime: asset.mime,
          size: asset.bytes.length,
          remotePath: null,
          syncEnabled: true,
          cloudState: 'pending',
          createdAt: now,
          updatedAt: now,
        });
        const location = privateFileLocation(a.userId, asset.id, asset.mime);
        uploaded.push({ client: a.client, ...location });
      }
      await first.repository.saveBook(book);
      await first.repository.saveChapter(chapter);
      await first.repository.saveRecording({
        id: randomUUID(),
        title: 'Áudio de teste',
        fileId: audioId,
        bookId,
        chapterId,
        ideaId: null,
        duration: 0.01,
        status: 'ready',
        transcript: '',
        transcriptionStatus: 'none',
        createdAt: now,
        updatedAt: now,
      });
      await first.engine.run();
      assert.equal((await first.repository.load()).pendingSync, 0);
      const rows = requireSuccess(
        await a.client
          .from('pv_documents')
          .select('entity_type,entity_id,data')
          .in('entity_id', [bookId, chapterId, imageId, audioId]),
      );
      assert.equal(rows.length, 4);
      for (const row of rows.filter((item) => item.entity_type === 'files'))
        assert.equal(row.data.localUri, null);
    });
    await verify('Supabase → outro SQLite e download privado PNG/WAV', async () => {
      await second.engine.run();
      const snapshot = await second.repository.load();
      assert.equal(snapshot.books.find((item) => item.id === bookId)?.title, book.title);
      assert.equal(snapshot.chapters.find((item) => item.id === chapterId)?.text, chapter.text);
      for (const asset of assets) {
        const file = snapshot.files.find((item) => item.id === asset.id);
        assert.equal(file.localUri, null);
        const downloaded = await downloadRemoteBytes(a.client, second.repository, file);
        assert.deepEqual(downloaded.bytes, asset.bytes);
        const location = privateFileLocation(a.userId, asset.id, asset.mime);
        const publicUrl = a.client.storage.from(location.bucket).getPublicUrl(location.path)
          .data.publicUrl;
        const publicResponse = await fetch(publicUrl, { signal: AbortSignal.timeout(20000) });
        assert.equal(publicResponse.ok, false);
      }
    });
    await verify('Offline e conflito preservado entre dois bancos SQLite', async () => {
      await first.repository.saveChapter({
        ...chapter,
        text: 'Escrita offline A.',
        html: '<p>Escrita offline A.</p>',
      });
      await second.repository.saveChapter({
        ...chapter,
        text: 'Escrita offline B.',
        html: '<p>Escrita offline B.</p>',
      });
      const before = requireSuccess(
        await a.client
          .from('pv_documents')
          .select('data')
          .eq('entity_type', 'chapters')
          .eq('entity_id', chapterId)
          .single(),
      );
      assert.equal(before.data.text, chapter.text);
      await first.engine.run();
      await second.engine.run();
      const conflict = (await second.repository.load()).conflicts.find(
        (item) => item.entityId === chapterId,
      );
      assert.ok(conflict);
      assert.equal(JSON.parse(conflict.localPayload).text, 'Escrita offline B.');
      assert.equal(JSON.parse(conflict.remotePayload).text, 'Escrita offline A.');
      await second.repository.resolveConflict(conflict, 'local');
      await second.engine.run();
      await first.engine.run();
      assert.equal(
        (await first.repository.load()).chapters.find((item) => item.id === chapterId).text,
        'Escrita offline B.',
      );
    });
    if (b)
      await verify(
        'RLS: outra conta não lê documentos, arquivos nem vínculos da primeira',
        async () => {
          const other = await device(b, 'device-b');
          await other.engine.run();
          assert.equal((await other.repository.load()).books.length, 0);
          assert.deepEqual(
            requireSuccess(
              await b.client.from('pv_documents').select('entity_id').eq('owner_id', a.userId),
            ),
            [],
          );
          const ideaId = randomUUID();
          const foreign = await b.client.rpc('pv_push', {
            p_operation_id: randomUUID(),
            p_entity_type: 'ideas',
            p_entity_id: ideaId,
            p_base_version: 0,
            p_data: {
              id: ideaId,
              bookId,
              chapterId: null,
              title: 'Vínculo indevido de teste',
              body: 'Texto de teste',
              favorite: 0,
              details: '{}',
              createdAt: now,
              updatedAt: now,
              deletedAt: null,
              deletedBy: null,
            },
          });
          assert.equal(foreign.error?.code, '23503');
          const direct = await b.client.from('pv_documents').insert({
            owner_id: a.userId,
            entity_type: 'books',
            entity_id: randomUUID(),
            data: {},
            version: 1,
            sequence: 999999,
          });
          assert.ok(direct.error);
          for (const asset of assets) {
            const location = privateFileLocation(a.userId, asset.id, asset.mime);
            assert.ok((await b.client.storage.from(location.bucket).download(location.path)).error);
            assert.deepEqual(
              requireSuccess(await b.client.storage.from(location.bucket).list(a.userId)),
              [],
            );
            assert.ok(
              (
                await b.client.storage
                  .from(location.bucket)
                  .upload(
                    `${a.userId}/${randomUUID()}.${location.extension}`,
                    Uint8Array.from(asset.bytes).buffer,
                    { contentType: asset.mime },
                  )
              ).error,
            );
          }
        },
      );
    else
      report.blocked.push({
        label: 'RLS entre duas contas reais',
        reason: 'Segunda conta não confirmada.',
      });
    await verify('Exclusão lógica e restauração sincronizadas', async () => {
      await first.repository.remove('books', bookId);
      await first.engine.run();
      await second.engine.run();
      assert.equal(
        (await second.repository.load()).books.some((item) => item.id === bookId),
        false,
      );
      await first.repository.restore('books', bookId);
      await first.engine.run();
      await second.engine.run();
      assert.equal(
        (await second.repository.load()).books.some((item) => item.id === bookId),
        true,
      );
    });
    if (config.recovery !== false) {
      try {
        await emailFlow(a.client, 'recuperar a conta A', (redirectTo) =>
          a.client.auth.resetPasswordForEmail(a.email, { redirectTo }),
        );
        const nextPassword = `${randomUUID()}-Aa2!`;
        requireSuccess(await a.client.auth.updateUser({ password: nextPassword }));
        requireSuccess(await a.client.auth.signOut({ scope: 'local' }));
        assert.equal(
          requireSuccess(
            await a.client.auth.signInWithPassword({ email: a.email, password: nextPassword }),
          ).user.id,
          a.userId,
        );
        report.passed.push('Recuperação de senha e login com nova senha');
        console.log('APROVADO: recuperação de senha e login com nova senha');
      } catch (error) {
        report.blocked.push({ label: 'Recuperação real por e-mail', reason: diagnostic(error) });
        console.log(
          `BLOQUEADO: recuperação (${diagnostic(error)}). O SMTP padrão pode limitar mensagens nesta hora.`,
        );
      }
    }
  } else
    report.blocked.push({
      label: 'Dados e Storage autenticados',
      reason: 'Nenhuma conta de teste confirmada.',
    });
} catch (error) {
  report.failed.push({ label: 'Execução do teste remoto', reason: diagnostic(error) });
  console.log(`FALHOU: teste remoto (${diagnostic(error)})`);
} finally {
  for (const { client, path, bucket } of uploaded) {
    const result = await client.storage
      .from(bucket)
      .remove([path])
      .catch(() => ({ error: { message: 'network' } }));
    if (result.error)
      report.blocked.push({ label: 'Limpeza de arquivo de teste', reason: `${bucket}/${path}` });
  }
  for (const client of clients) {
    await client.auth.signOut({ scope: 'local' }).catch(() => undefined);
    client.auth.stopAutoRefresh();
  }
  for (const db of databases) db.close();
  for (const flow of flows.values()) clearTimeout(flow.timer);
  await new Promise((resolve) => server.close(resolve));
  report.finishedAt = new Date().toISOString();
  await writeFile(new URL('report.json', folder), `${JSON.stringify(report, null, 2)}\n`);
  const ids = report.users.map((id) => `'${id}'`).join(',');
  await writeFile(
    new URL('cleanup.sql', folder),
    ids
      ? `-- Executar após conferir o relatório; remove somente contas desta execução.\nbegin;\ndelete from auth.users where id in (${ids}) and raw_user_meta_data->>'integration_run'='${runId}' and created_at >= '${report.registrationFloor}'::timestamptz;\ncommit;\n`
      : '-- Nenhuma conta confirmada para remover.\n',
  );
  console.log(`Relatório: .expo/integration/${runId}/report.json`);
  console.log(
    `Limpeza das contas de teste pelo proprietário: .expo/integration/${runId}/cleanup.sql`,
  );
  process.exitCode = report.failed.length ? 1 : report.blocked.length ? 2 : 0;
}
