import { createClient, processLock, type SupportedStorage } from '@supabase/supabase-js';

export function sessionStorageKey(url: string): string {
  return `pv.${new URL(url).hostname}.auth`;
}

export function createAuthClient(url: string, key: string, storage: SupportedStorage) {
  return createClient(url, key, {
    auth: {
      storage,
      storageKey: sessionStorageKey(url),
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
      flowType: 'pkce',
      lock: processLock,
    },
    global: {
      fetch: async (input, init) => {
        const controller = new AbortController();
        const cancel = () => controller.abort();
        const timer = setTimeout(cancel, 20000);
        if (init?.signal?.aborted) cancel();
        else init?.signal?.addEventListener('abort', cancel);
        try {
          return await fetch(input, { ...init, signal: controller.signal });
        } finally {
          clearTimeout(timer);
          init?.signal?.removeEventListener('abort', cancel);
        }
      },
    },
  });
}
