import { authFailure } from './errors.ts';
import { UserFacingError } from '../../core/errors.ts';

interface CallbackClient {
  auth: {
    exchangeCodeForSession: (
      code: string,
    ) => Promise<{ error: { message?: string; code?: string } | null }>;
  };
}

export function createCallbackHandler(now = Date.now) {
  const clients = new WeakMap<
    CallbackClient,
    Map<string, { expires: number; promise: Promise<void> }>
  >();
  function consume(client: CallbackClient, url: string): Promise<void> {
    let code: string | null;
    try {
      const parsed = new URL(url);
      code = parsed.searchParams.get('code');
      if (parsed.searchParams.has('error') || !code) throw new Error('Callback inválido.');
    } catch {
      return Promise.reject(
        new UserFacingError(
          'Este link é inválido ou expirou. Peça um novo e-mail pelo aplicativo.',
        ),
      );
    }
    let pending = clients.get(client);
    if (!pending) {
      pending = new Map();
      clients.set(client, pending);
    }
    for (const [key, value] of pending) if (value.expires <= now()) pending.delete(key);
    const previous = pending.get(code);
    if (previous) return previous.promise;
    const key = code;
    const entries = pending;
    const promise = Promise.resolve()
      .then(async () => {
        const { error } = await client.auth.exchangeCodeForSession(key);
        authFailure(error);
      })
      .catch((error: unknown) => {
        entries.delete(key);
        throw error;
      });
    entries.set(key, { expires: now() + 5 * 60 * 1000, promise });
    while (entries.size > 8) entries.delete(entries.keys().next().value!);
    return promise;
  }
  return Object.assign(consume, {
    clear(client: CallbackClient) {
      clients.delete(client);
    },
  });
}

// Sobrevive à remontagem do banco e da navegação quando a confirmação abre a conta.
// Códigos ficam somente em memória, por tempo limitado, e nunca são registrados em logs.
export const consumeAuthCallback = createCallbackHandler();
