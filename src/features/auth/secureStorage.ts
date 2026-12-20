export interface SecretStore {
  getItemAsync: (key: string) => Promise<string | null>;
  setItemAsync: (key: string, value: string) => Promise<void>;
  deleteItemAsync: (key: string) => Promise<void>;
}
interface Manifest {
  version: 1;
  generation: string;
  parts: number;
}
/** SecureStore em partes pequenas; o ponteiro só muda após a gravação completa. */
export function createSecureStorage(store: SecretStore, createId: () => string) {
  const queues = new Map<string, Promise<unknown>>();
  function serial<T>(key: string, action: () => Promise<T>): Promise<T> {
    if (!/^[\w.-]+$/.test(key)) return Promise.reject(new Error('Chave de sessão inválida.'));
    const result = (queues.get(key) ?? Promise.resolve()).catch(() => undefined).then(action);
    queues.set(key, result);
    void result
      .finally(() => {
        if (queues.get(key) === result) queues.delete(key);
      })
      .catch(() => undefined);
    return result;
  }
  function parse(value: string | null): Manifest | null {
    if (value === null) return null;
    const data: unknown = JSON.parse(value);
    if (
      !data ||
      typeof data !== 'object' ||
      !('version' in data) ||
      data.version !== 1 ||
      !('generation' in data) ||
      typeof data.generation !== 'string' ||
      !/^[\w-]+$/.test(data.generation) ||
      !('parts' in data) ||
      typeof data.parts !== 'number' ||
      !Number.isInteger(data.parts) ||
      data.parts < 1 ||
      data.parts > 200
    )
      throw new Error('A sessão guardada não pôde ser lida.');
    return data as Manifest;
  }
  async function clean(key: string, manifest: Manifest | null) {
    if (manifest)
      await Promise.all(
        Array.from({ length: manifest.parts }, (_, index) =>
          store.deleteItemAsync(`${key}.${manifest.generation}.${index}`),
        ),
      );
  }
  return {
    getItem(key: string): Promise<string | null> {
      return serial(key, async () => {
        const manifest = parse(await store.getItemAsync(key));
        if (!manifest) return null;
        const parts = await Promise.all(
          Array.from({ length: manifest.parts }, (_, index) =>
            store.getItemAsync(`${key}.${manifest.generation}.${index}`),
          ),
        );
        if (parts.some((part) => part === null))
          throw new Error('A sessão guardada está incompleta. Tente abrir novamente.');
        return parts.join('');
      });
    },
    setItem(key: string, value: string): Promise<void> {
      return serial(key, async () => {
        const previous = parse(await store.getItemAsync(key));
        const parts: string[] = [];
        let part = '',
          length = 0;
        for (const character of value) {
          const point = character.codePointAt(0)!;
          const bytes = point < 0x80 ? 1 : point < 0x800 ? 2 : point < 0x10000 ? 3 : 4;
          if (length + bytes > 1400) {
            parts.push(part);
            part = '';
            length = 0;
          }
          part += character;
          length += bytes;
        }
        parts.push(part);
        if (parts.length > 200)
          throw new Error('Sessão maior que o limite de armazenamento seguro.');
        const manifest: Manifest = { version: 1, generation: createId(), parts: parts.length };
        try {
          for (const [index, content] of parts.entries())
            await store.setItemAsync(`${key}.${manifest.generation}.${index}`, content);
          await store.setItemAsync(key, JSON.stringify(manifest));
        } catch (error) {
          await clean(key, manifest).catch(() => undefined);
          throw error;
        }
        await clean(key, previous).catch(() => undefined);
      });
    },
    removeItem(key: string): Promise<void> {
      return serial(key, async () => {
        const manifest = parse(await store.getItemAsync(key));
        await store.deleteItemAsync(key);
        await clean(key, manifest).catch(() => undefined);
      });
    },
  };
}
