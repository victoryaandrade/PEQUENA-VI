export interface WriterState {
  pending: boolean;
  failed: boolean;
  savedAt: number | null;
}

/** Mantém o snapshot mais recente durante falhas e nunca executa dois saves em paralelo. */
export class DurableWriter<T> {
  private readonly save: (value: T) => Promise<void>;
  private value: { sequence: number; content: T } | null = null;
  private sequence = 0;
  private running: Promise<void> | null = null;
  private state: WriterState = { pending: false, failed: false, savedAt: null };
  private readonly listeners = new Set<() => void>();

  constructor(save: (value: T) => Promise<void>) {
    this.save = save;
  }
  getSnapshot = (): WriterState => this.state;
  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  private emit(patch: Partial<WriterState>): void {
    this.state = { ...this.state, ...patch };
    for (const listener of this.listeners) listener();
  }
  submit(value: T): Promise<void> {
    this.value = { sequence: ++this.sequence, content: value };
    this.emit({ pending: true });
    return this.start();
  }
  private start(): Promise<void> {
    if (this.running) return this.running;
    this.running = this.drain().finally(() => {
      this.running = null;
      if (this.value && !this.state.failed) void this.start().catch(() => undefined);
    });
    return this.running;
  }
  private async drain(): Promise<void> {
    try {
      while (this.value) {
        const next = this.value;
        await this.save(next.content);
        if (this.value?.sequence === next.sequence) this.value = null;
        this.emit({ pending: this.value !== null, failed: false, savedAt: Date.now() });
      }
    } catch (error) {
      this.emit({ pending: true, failed: true });
      throw error;
    }
  }
  async flush(): Promise<void> {
    if (this.running) await this.running;
    if (this.value) await this.start();
  }
  async discard(): Promise<void> {
    try {
      if (this.running) await this.running;
    } catch {
      /* Descarte somente por decisão explícita. */
    }
    this.value = null;
    this.emit({ pending: false, failed: false });
  }
}
