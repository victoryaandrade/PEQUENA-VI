import 'react-native-url-polyfill/auto';
import { isAuthRetryableFetchError, type Session } from '@supabase/supabase-js';
import * as SecureStore from 'expo-secure-store';
import { randomUUID } from 'expo-crypto';
import { createSecureStorage } from './secureStorage';
import { createAuthClient, sessionStorageKey } from './createClient';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key =
  process.env.EXPO_PUBLIC_SUPABASE_KEY || process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
export const authStorageKey = url ? sessionStorageKey(url) : 'pv.unconfigured.auth';
export const authStorage = createSecureStorage(
  {
    getItemAsync: SecureStore.getItemAsync,
    setItemAsync: (name, value) =>
      SecureStore.setItemAsync(name, value, {
        keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
      }),
    deleteItemAsync: SecureStore.deleteItemAsync,
  },
  randomUUID,
);
export const supabase = url && key ? createAuthClient(url, key, authStorage) : null;
export async function initialSession(): Promise<Session | null> {
  if (!supabase) return null;
  const saved = await authStorage.getItem(authStorageKey);
  const { data, error } = await supabase.auth.getSession();
  if (!error) return data.session;
  // Em falha transitória de rede, abrir apenas o espaço local da sessão já
  // autenticada e guardada no SecureStore; as RPCs continuam exigindo JWT válido.
  if (isAuthRetryableFetchError(error) && saved) {
    const cached: unknown = JSON.parse(saved);
    if (
      cached &&
      typeof cached === 'object' &&
      'user' in cached &&
      cached.user &&
      typeof cached.user === 'object' &&
      'id' in cached.user &&
      typeof cached.user.id === 'string' &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        cached.user.id,
      ) &&
      'access_token' in cached &&
      typeof cached.access_token === 'string' &&
      'refresh_token' in cached &&
      typeof cached.refresh_token === 'string'
    )
      return cached as Session;
  }
  throw error;
}
