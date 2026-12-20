import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, AppState, Modal, Pressable, Text, View } from 'react-native';
import type { Session } from '@supabase/supabase-js';
import { initialSession, supabase } from './client';
import { authFailure } from './errors';
import { consumeAuthCallback } from './callback';
import { flushPendingWrites } from '@/core/database/WriteQueue';

interface AuthState {
  session: Session | null;
  configured: boolean;
  recovering: boolean;
  completeRecovery: () => void;
  signOut: () => Promise<void>;
}
const Context = createContext<AuthState | null>(null);
function AuthProblem({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <View
      style={{
        flex: 1,
        padding: 28,
        gap: 20,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#F7F3ED',
      }}
    >
      <Text style={{ color: '#493630', textAlign: 'center' }}>{message}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Tentar novamente"
        onPress={onRetry}
        style={{ padding: 18, backgroundColor: '#493630', borderRadius: 12 }}
      >
        <Text style={{ color: '#FFFCF8' }}>Tentar novamente</Text>
      </Pressable>
    </View>
  );
}
export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(!supabase);
  const [initialError, setInitialError] = useState(false);
  const [switching, setSwitching] = useState(false);
  const [switchError, setSwitchError] = useState(false);
  const [recovering, setRecovering] = useState(false);
  const currentId = useRef<string | null>(null);
  const pendingSession = useRef<Session | null>(null);
  const changeNumber = useRef(0);
  const mounted = useRef(true);
  async function switchSession(next: Session | null) {
    const number = ++changeNumber.current;
    pendingSession.current = next;
    if (next?.user.id !== currentId.current && (next || currentId.current)) {
      setSwitching(true);
      setSwitchError(false);
      try {
        await flushPendingWrites();
      } catch {
        if (mounted.current && number === changeNumber.current) setSwitchError(true);
        return;
      }
    }
    if (!mounted.current || number !== changeNumber.current) return;
    currentId.current = next?.user.id ?? null;
    setSession(next);
    setReady(true);
    setInitialError(false);
    setSwitching(false);
    if (!next) setRecovering(false);
  }
  async function initialize() {
    if (!supabase) {
      setReady(true);
      return;
    }
    setInitialError(false);
    await switchSession(await initialSession());
  }
  useEffect(() => {
    mounted.current = true;
    if (!supabase) return;
    const client = supabase;
    const { data: listener } = client.auth.onAuthStateChange((event, next) => {
      if (event === 'SIGNED_OUT') consumeAuthCallback.clear(client);
      if (event === 'PASSWORD_RECOVERY') setRecovering(true);
      // O callback do Supabase não pode aguardar chamadas que adquiram o lock de Auth.
      if (event !== 'INITIAL_SESSION')
        queueMicrotask(() => {
          void switchSession(next);
        });
    });
    void initialSession()
      .then((saved) => {
        void switchSession(saved);
      })
      .catch(() => {
        if (mounted.current) setInitialError(true);
      });
    if (AppState.currentState === 'active') client.auth.startAutoRefresh();
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') client.auth.startAutoRefresh();
      else client.auth.stopAutoRefresh();
    });
    return () => {
      mounted.current = false;
      listener.subscription.unsubscribe();
      appState.remove();
      client.auth.stopAutoRefresh();
    };
    // Cliente é um singleton. Transições são serializadas pelo número da alteração.
  }, []);
  if (!ready)
    return initialError ? (
      <AuthProblem
        message="Não foi possível abrir sua sessão com segurança. Seus dados foram preservados."
        onRetry={() => {
          void initialize().catch(() => setInitialError(true));
        }}
      />
    ) : (
      <View style={{ flex: 1, justifyContent: 'center', backgroundColor: '#F7F3ED' }}>
        <ActivityIndicator accessibilityLabel="Abrindo sessão" />
      </View>
    );
  return (
    <Context.Provider
      value={{
        session,
        configured: !!supabase,
        recovering,
        completeRecovery: () => setRecovering(false),
        async signOut() {
          await flushPendingWrites();
          if (!supabase) return;
          const { error } = await supabase.auth.signOut({ scope: 'local' });
          authFailure(error);
        },
      }}
    >
      {children}
      <Modal visible={switching} animationType="fade" onRequestClose={() => undefined}>
        {switchError ? (
          <AuthProblem
            message="Não foi possível guardar todas as alterações antes de trocar de espaço. Tente novamente para preservar sua escrita."
            onRetry={() => {
              void switchSession(pendingSession.current);
            }}
          />
        ) : (
          <View style={{ flex: 1, backgroundColor: '#F7F3ED', justifyContent: 'center' }}>
            <ActivityIndicator accessibilityLabel="Guardando alterações e trocando de espaço" />
          </View>
        )}
      </Modal>
    </Context.Provider>
  );
}
export function useAuth(): AuthState {
  const value = useContext(Context);
  if (!value) throw new Error('AuthProvider ausente.');
  return value;
}
