import type { RawRecord, StudioRepository } from '../workspace/studioRepository.ts';
import type { EntityKind, SyncOperation } from '../../shared/types/studio.ts';

export interface RemoteRecord {
  entityType: EntityKind;
  entityId: string;
  data: RawRecord;
  version: number;
  sequence: number;
}
export interface SyncTransport {
  assertOwner: (ownerId: string) => Promise<void>;
  push: (
    operation: SyncOperation,
    data: RawRecord,
    signal: AbortSignal,
  ) => Promise<{ applied: boolean; version: number; data?: RawRecord }>;
  pull: (
    cursor: number,
    signal: AbortSignal,
  ) => Promise<{ records: RemoteRecord[]; cursor: number; hasMore: boolean }>;
}
export class SyncEngine {
  private running: Promise<void> | null = null;
  private controller = new AbortController();
  private recovered = false;
  private readonly repository: StudioRepository;
  private readonly transport: SyncTransport;
  constructor(repository: StudioRepository, transport: SyncTransport) {
    this.repository = repository;
    this.transport = transport;
  }
  stop(): void {
    this.controller.abort();
  }
  run(): Promise<void> {
    if (this.running) return this.running;
    if (this.controller.signal.aborted) return Promise.resolve();
    this.running = this.synchronize().finally(() => {
      this.running = null;
    });
    return this.running;
  }
  private async synchronize(): Promise<void> {
    const signal = this.controller.signal;
    const check = async () => {
      if (signal.aborted) throw new Error('Sincronização interrompida.');
      await this.transport.assertOwner(this.repository.ownerId);
    };
    await check();
    if (!this.recovered) {
      await this.repository.recoverOperations();
      this.recovered = true;
    }
    for (let index = 0; index < 200; index++) {
      await check();
      const operation = await this.repository.claimOperation();
      if (!operation) break;
      try {
        const data = JSON.parse(operation.payload) as RawRecord;
        const result = await this.transport.push(operation, data, signal);
        await check();
        if (result.applied) await this.repository.acknowledge(operation, result.version);
        else {
          if (!result.data || result.version < 1) throw new Error('Resposta de conflito inválida.');
          await this.repository.createConflict(operation, result.data, result.version);
        }
      } catch (error) {
        await this.repository.retry(operation);
        throw error;
      }
    }
    for (let page = 0; page < 100; page++) {
      await check();
      const cursor = await this.repository.syncCursor();
      const next = await this.transport.pull(cursor, signal);
      await check();
      if (
        !Number.isSafeInteger(next.cursor) ||
        next.cursor < cursor ||
        (next.hasMore && next.cursor <= cursor)
      )
        throw new Error('Cursor de sincronização inválido.');
      await this.repository.pullRecords(next.records, next.cursor);
      if (!next.hasMore) break;
    }
  }
}
