import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { Blob } from 'node:buffer';
import { PGlite } from '@electric-sql/pglite';
import { StudioRepository } from '../src/features/workspace/studioRepository.ts';
import { SyncEngine } from '../src/features/sync/SyncEngine.ts';
import {
  createRemoteTransport,
  downloadRemoteBytes,
} from '../src/features/sync/remoteTransport.ts';
import { defaultBookSettings } from '../src/shared/types/studio.ts';
import { testDatabase } from './helpers/sqlite.mjs';

const ownerA = '10000000-0000-4000-8000-000000000001';
const ownerB = '20000000-0000-4000-8000-000000000001';
const stamp = '2026-12-19T10:00:00.000Z';
function book(id = randomUUID(), title = 'Livro sincronizado') {
  return {
    id,
    title,
    synopsis: 'Memória e inspiração.',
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
}

async function postgres() {
  const pg = new PGlite();
  await pg.exec(`
    create role anon; create role authenticated;
    create schema auth; create schema storage;
    create table auth.users(id uuid primary key);
    insert into auth.users values('${ownerA}'),('${ownerB}');
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    create table storage.buckets(id text primary key,name text not null,public boolean not null,file_size_limit bigint,allowed_mime_types text[]);
    create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text references storage.buckets(id),name text not null,owner_id text,unique(bucket_id,name));
    alter table storage.objects enable row level security;
    create function storage.foldername(name text) returns text[] language sql immutable as $$ select (string_to_array(name,'/'))[1:array_length(string_to_array(name,'/'),1)-1] $$;
    grant usage on schema public,auth,storage to anon,authenticated;
    grant execute on function auth.uid(),storage.foldername(text) to anon,authenticated;
    grant select,insert,update,delete on storage.objects to authenticated;
  `);
  await pg.exec(
    await readFile(
      new URL('../supabase/migrations/202612190001_workspace.sql', import.meta.url),
      'utf8',
    ),
  );
  return pg;
}
async function asUser(pg, id) {
  await pg.exec('reset role');
  await pg.query("select set_config('request.jwt.claim.sub',$1,false)", [id ?? '']);
  await pg.exec(id ? 'set role authenticated' : 'set role anon');
}
function testClient(pg, ownerId, hooks = {}, bytesByPath = new Map()) {
  return {
    auth: {
      async getSession() {
        return { data: { session: { user: { id: ownerId } } }, error: null };
      },
    },
    rpc(name, args) {
      return {
        async abortSignal(signal) {
          assert.equal(signal.aborted, false);
          await asUser(pg, ownerId);
          const row =
            name === 'pv_push'
              ? await pg.query('select public.pv_push($1,$2,$3,$4,$5::jsonb) as result', [
                  args.p_operation_id,
                  args.p_entity_type,
                  args.p_entity_id,
                  args.p_base_version,
                  JSON.stringify(args.p_data),
                ])
              : await pg.query('select public.pv_pull($1,$2) as result', [
                  args.p_cursor,
                  args.p_limit,
                ]);
          if (name === 'pv_push' && hooks.afterPush) await hooks.afterPush();
          return { data: row.rows[0].result, error: null };
        },
      };
    },
    storage: {
      from(bucket) {
        return {
          async upload(path, body, options) {
            assert.ok(body instanceof ArrayBuffer, 'Native upload must send an ArrayBuffer.');
            assert.equal(options.upsert, false);
            await asUser(pg, ownerId);
            try {
              await pg.query(
                'insert into storage.objects(bucket_id,name,owner_id) values($1,$2,$3)',
                [bucket, path, ownerId],
              );
            } catch (error) {
              return {
                error: {
                  message: error.message,
                  statusCode: error.code === '23505' ? '409' : '403',
                },
              };
            }
            bytesByPath.set(`${bucket}/${path}`, new Uint8Array(body));
            return { error: null, data: { path } };
          },
          async download(path) {
            await asUser(pg, ownerId);
            const found = await pg.query(
              'select id from storage.objects where bucket_id=$1 and name=$2',
              [bucket, path],
            );
            return found.rows.length && bytesByPath.has(`${bucket}/${path}`)
              ? { data: new Blob([bytesByPath.get(`${bucket}/${path}`)]), error: null }
              : { data: null, error: { message: 'Object not found', statusCode: '404' } };
          },
        };
      },
    },
  };
}
function transport(pg, repository, hooks = {}) {
  return createRemoteTransport(testClient(pg, repository.ownerId, hooks), repository, {
    async read() {
      throw new Error('No file fixture configured.');
    },
  });
}

test('real PostgreSQL migration, RLS and SQLite synchronization integrate without paid services', async (t) => {
  const pg = await postgres();
  try {
    await t.test(
      'anonymous clients cannot read documents or execute synchronization RPCs',
      async () => {
        await asUser(pg, null);
        await assert.rejects(pg.query('select * from public.pv_documents'));
        await assert.rejects(pg.query('select public.pv_pull(0,100)'));
      },
    );

    await t.test(
      'two devices synchronize offline edits and preserve both sides of a conflict',
      async () => {
        const first = await testDatabase(),
          second = await testDatabase();
        try {
          const a = new StudioRepository(first.adapter, { ownerId: ownerA });
          const b = new StudioRepository(second.adapter, { ownerId: ownerA });
          const original = book();
          const engineA = new SyncEngine(a, transport(pg, a)),
            engineB = new SyncEngine(b, transport(pg, b));
          await a.saveBook(original);
          await engineA.run();
          await engineB.run();
          assert.equal(
            (await b.load()).books.find((item) => item.id === original.id).title,
            original.title,
          );
          await a.saveBook({ ...original, title: 'Versão offline do primeiro aparelho' });
          await b.saveBook({ ...original, title: 'Versão offline do segundo aparelho' });
          await engineA.run();
          await engineB.run();
          const snapshot = await b.load();
          const conflict = snapshot.conflicts.find((item) => item.entityId === original.id);
          assert.ok(conflict);
          assert.equal(
            JSON.parse(conflict.localPayload).title,
            'Versão offline do segundo aparelho',
          );
          assert.equal(
            JSON.parse(conflict.remotePayload).title,
            'Versão offline do primeiro aparelho',
          );
          assert.ok(
            (await b.versions('books', original.id)).filter((item) => item.protected).length >= 2,
          );
          await b.resolveConflict(conflict, 'local');
          await engineB.run();
          await engineA.run();
          assert.equal(
            (await a.load()).books.find((item) => item.id === original.id).title,
            'Versão offline do segundo aparelho',
          );
          assert.equal((await b.load()).pendingSync, 0);
        } finally {
          first.db.close();
          second.db.close();
        }
      },
    );

    await t.test(
      'cross-account reads and foreign references are refused by actual RLS and foreign keys',
      async () => {
        await asUser(pg, ownerA);
        const own = await pg.query(
          "select entity_id from public.pv_documents where entity_type='books' limit 1",
        );
        const receipt = (
          await pg.query(
            "select operation.*,document.data as current_payload from public.pv_operations operation join public.pv_documents document using(owner_id,entity_type,entity_id) where operation.entity_type='books' limit 1",
          )
        ).rows[0];
        await assert.rejects(
          pg.query('select public.pv_push($1,$2,$3,$4,$5::jsonb)', [
            receipt.operation_id,
            receipt.entity_type,
            receipt.entity_id,
            receipt.base_version,
            JSON.stringify({ ...receipt.current_payload, title: 'Outro payload com o mesmo UUID' }),
          ]),
        );
        await asUser(pg, ownerB);
        assert.equal((await pg.query('select * from public.pv_documents')).rows.length, 0);
        await assert.rejects(
          pg.query(
            'insert into public.pv_documents(owner_id,entity_type,entity_id,data,version,sequence) values($1,$2,$3,$4,1,1)',
            [ownerA, 'books', randomUUID(), '{}'],
          ),
        );
        const ideaId = randomUUID();
        await assert.rejects(
          pg.query('select public.pv_push($1,$2,$3,0,$4::jsonb)', [
            randomUUID(),
            'ideas',
            ideaId,
            JSON.stringify({
              id: ideaId,
              bookId: own.rows[0].entity_id,
              title: 'Tentativa indevida',
            }),
          ]),
        );
        assert.equal((await pg.query('select * from public.pv_documents')).rows.length, 0);
      },
    );

    await t.test(
      'private Storage policies isolate folders and prevent file overwrites',
      async () => {
        const id = randomUUID();
        await asUser(pg, ownerA);
        await pg.query('insert into storage.objects(bucket_id,name,owner_id) values($1,$2,$3)', [
          'pv-images',
          `${ownerA}/${id}.png`,
          ownerA,
        ]);
        await assert.rejects(
          pg.query('insert into storage.objects(bucket_id,name,owner_id) values($1,$2,$3)', [
            'pv-images',
            `${ownerB}/${id}.png`,
            ownerA,
          ]),
        );
        assert.equal(
          (
            await pg.query('update storage.objects set name=$1 returning id', [
              `${ownerA}/replaced.png`,
            ])
          ).rows.length,
          0,
        );
        await asUser(pg, ownerB);
        assert.equal((await pg.query('select * from storage.objects')).rows.length, 0);
        assert.equal((await pg.query('delete from storage.objects returning id')).rows.length, 0);
      },
    );

    await t.test(
      'RPC retries remain idempotent even when the first response is lost and newer text is queued',
      async () => {
        const local = await testDatabase();
        try {
          let now = Date.parse(stamp),
            lost = true;
          const repository = new StudioRepository(local.adapter, {
            ownerId: ownerA,
            now: () => new Date(now).toISOString(),
          });
          const original = book();
          const network = transport(pg, repository, {
            afterPush: async () => {
              if (lost) {
                lost = false;
                throw new Error('response lost');
              }
            },
          });
          const engine = new SyncEngine(repository, network);
          await repository.saveBook(original);
          await assert.rejects(engine.run());
          await repository.saveBook({ ...original, title: 'Texto mais recente preservado' });
          assert.equal((await repository.load()).pendingSync, 2);
          now += 60000;
          await engine.run();
          assert.equal((await repository.load()).pendingSync, 0);
          await asUser(pg, ownerA);
          const row = await pg.query(
            'select data,version from public.pv_documents where entity_id=$1',
            [original.id],
          );
          assert.equal(row.rows[0].data.title, 'Texto mais recente preservado');
          assert.equal(row.rows[0].version, 2);
          const operations = await pg.query(
            'select count(*)::int as count from public.pv_operations where entity_id=$1',
            [original.id],
          );
          assert.equal(operations.rows[0].count, 2);
        } finally {
          local.db.close();
        }
      },
    );

    await t.test('pull includes parent dependencies without skipping the page cursor', async () => {
      await asUser(pg, ownerB);
      const parent = randomUUID(),
        child = randomUUID();
      const rawBook = {
        id: parent,
        title: 'Livro pai',
        synopsis: '',
        color: 'clay',
        details: '{}',
        status: 'writing',
        favorite: 0,
        targetWords: 0,
        deadline: '',
        lastOpenedAt: null,
        createdAt: stamp,
        updatedAt: stamp,
        deletedAt: null,
        deletedBy: null,
      };
      const rawChapter = {
        id: child,
        bookId: parent,
        title: 'Capítulo filho',
        html: '<p>Escrita.</p>',
        text: 'Escrita.',
        position: 0,
        status: 'writing',
        notes: '',
        cursor: 0,
        createdAt: stamp,
        updatedAt: stamp,
        deletedAt: null,
        deletedBy: null,
      };
      const push = async (kind, id, revision, data) =>
        pg.query('select public.pv_push($1,$2,$3,$4,$5::jsonb)', [
          randomUUID(),
          kind,
          id,
          revision,
          JSON.stringify(data),
        ]);
      await push('books', parent, 0, rawBook);
      await push('chapters', child, 0, rawChapter);
      await push('books', parent, 1, { ...rawBook, title: 'Livro pai atualizado depois' });
      const page = (await pg.query('select public.pv_pull(0,1) as data')).rows[0].data;
      assert.equal(page.cursor, 2);
      assert.equal(page.records.length, 2);
      assert.ok(page.records.some((item) => item.entityId === parent && item.sequence === 3));
      const local = await testDatabase();
      try {
        const repository = new StudioRepository(local.adapter, { ownerId: ownerB });
        await repository.pullRecords(page.records, page.cursor);
        assert.equal((await repository.load()).chapters[0].id, child);
        assert.equal(await repository.syncCursor(), 2);
      } finally {
        local.db.close();
      }
    });
    await t.test(
      'production transport uploads image/audio buffers and preserves each device local paths',
      async () => {
        const first = await testDatabase(),
          second = await testDatabase();
        try {
          const a = new StudioRepository(first.adapter, { ownerId: ownerA });
          const b = new StudioRepository(second.adapter, { ownerId: ownerA });
          const cloudBytes = new Map(),
            localBytes = new Map();
          const client = testClient(pg, ownerA, {}, cloudBytes);
          const engine = new SyncEngine(
            a,
            createRemoteTransport(client, a, {
              async read(ownerId, uri) {
                assert.equal(ownerId, ownerA);
                return localBytes.get(uri);
              },
            }),
          );
          const files = ['image/png', 'audio/wav'].map((mime, index) => ({
            id: randomUUID(),
            localUri: `fixture:${index}`,
            name: `File ${index}`,
            mime,
            size: 4,
            remotePath: null,
            syncEnabled: true,
            cloudState: 'pending',
            createdAt: stamp,
            updatedAt: stamp,
          }));
          for (const [index, file] of files.entries()) {
            localBytes.set(file.localUri, new Uint8Array([index, 1, 2, 255]));
            await a.saveFile(file);
          }
          await engine.run();
          for (const file of files)
            assert.equal(
              (await a.load()).files.find((item) => item.id === file.id).localUri,
              file.localUri,
            );
          await new SyncEngine(
            b,
            createRemoteTransport(client, b, {
              async read() {
                throw new Error('Remote device has no local files.');
              },
            }),
          ).run();
          const restored = await b.load();
          for (const file of files) {
            const remote = restored.files.find((item) => item.id === file.id);
            assert.equal(remote.localUri, null);
            assert.equal(remote.cloudState, 'downloadable');
            assert.deepEqual(
              (await downloadRemoteBytes(client, b, remote)).bytes,
              localBytes.get(file.localUri),
            );
            await assert.rejects(
              downloadRemoteBytes(testClient(pg, ownerB, {}, cloudBytes), b, remote),
            );
          }
        } finally {
          first.db.close();
          second.db.close();
        }
      },
    );
  } finally {
    await pg.close();
  }
});
