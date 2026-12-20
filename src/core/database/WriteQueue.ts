/** Serializa gravações e mantém o último erro visível até uma tentativa bem-sucedida. */
export class WriteQueue {
  private tail: Promise<void> = Promise.resolve();
  private failure: unknown = null;

  run<T>(action: () => Promise<T>): Promise<T> {
    const result = this.tail.then(action);
    this.tail = result.then(
      () => {
        this.failure = null;
      },
      (error: unknown) => {
        this.failure = error;
      },
    );
    return result;
  }

  async flush(): Promise<void> {
    await this.tail;
    if (this.failure) throw this.failure;
  }
}

export interface Flushable {
  flush(): Promise<void>;
}
const pending = new Set<Flushable>();
export function registerWriteQueue(queue: Flushable): () => void {
  pending.add(queue);
  return () => {
    pending.delete(queue);
  };
}
export async function flushPendingWrites(): Promise<void> {
  await Promise.all([...pending].map((queue) => queue.flush()));
}
