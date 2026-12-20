import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { AppState } from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import { useAuth } from '@/features/auth/AuthProvider';
import { supabase } from '@/features/auth/client';
import { useWorkspace } from '@/features/workspace/WorkspaceProvider';
import { userMessage } from '@/core/errors';
import { SyncEngine } from './SyncEngine';
import { createTransport } from './transport';

interface SyncState {
  busy: boolean;
  message: string;
  failed: boolean;
  synchronize: () => Promise<void>;
}
const Context = createContext<SyncState | null>(null);
export function SyncProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const userId = session?.user.id;
  const { repository, refresh, pendingSync } = useWorkspace();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [failed, setFailed] = useState(false);
  const engine = useMemo(
    () =>
      supabase && userId === repository.ownerId
        ? new SyncEngine(repository, createTransport(supabase, repository))
        : null,
    [repository, userId],
  );
  const synchronize = useCallback(async () => {
    if (!engine) return;
    const network = await NetInfo.fetch();
    if (network.isConnected === false || network.isInternetReachable === false) {
      setMessage('Sem conexão. Suas alterações ficam guardadas neste dispositivo.');
      setFailed(false);
      return;
    }
    setBusy(true);
    setFailed(false);
    setMessage('');
    try {
      await engine.run();
      await refresh();
      const snapshot = await repository.load();
      setMessage(
        snapshot.conflicts.length
          ? 'Há versões diferentes para revisar. Ambas foram preservadas.'
          : snapshot.pendingSync
            ? 'Há alterações aguardando uma nova tentativa.'
            : 'Dados sincronizados com sua conta.',
      );
    } catch (error) {
      setFailed(true);
      setMessage(
        userMessage(
          error,
          'A sincronização não terminou. Seus dados continuam neste dispositivo. Tente novamente.',
        ),
      );
    } finally {
      setBusy(false);
    }
  }, [engine, refresh, repository]);
  useEffect(() => {
    if (!engine) return;
    const connection = NetInfo.addEventListener((state) => {
      if (state.isConnected && AppState.currentState === 'active') void synchronize();
    });
    const app = AppState.addEventListener('change', (state) => {
      if (state === 'active') void synchronize();
    });
    const interval = setInterval(() => {
      if (AppState.currentState === 'active') void synchronize();
    }, 60000);
    return () => {
      connection();
      app.remove();
      clearInterval(interval);
      engine.stop();
    };
  }, [engine, synchronize]);
  useEffect(() => {
    if (!engine) return;
    const timer = setTimeout(() => {
      void synchronize();
    }, 700);
    return () => clearTimeout(timer);
  }, [engine, pendingSync, synchronize]);
  return (
    <Context.Provider
      value={{
        busy,
        failed,
        message: engine ? message : 'Espaço local. Entre na sua conta para sincronizar.',
        synchronize,
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function useSync(): SyncState {
  const value = useContext(Context);
  if (!value) throw new Error('SyncProvider ausente.');
  return value;
}
