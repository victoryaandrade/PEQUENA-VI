import { Text } from 'react-native';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { AuthChangeEvent, Session } from '@supabase/supabase-js';
import { AuthProvider, useAuth } from '@/features/auth/AuthProvider';
import { initialSession } from '@/features/auth/client';
import { databaseForUser } from '@/core/database/scope';
import { registerWriteQueue } from '@/core/database/WriteQueue';

jest.unmock('@/features/auth/AuthProvider');
let mockChange: ((event: AuthChangeEvent, session: Session | null) => void) | undefined;
jest.mock('@/features/auth/client', () => ({
  initialSession: jest.fn(),
  supabase: {
    auth: {
      onAuthStateChange: (callback: typeof mockChange) => {
        mockChange = callback;
        return { data: { subscription: { unsubscribe: jest.fn() } } };
      },
      startAutoRefresh: jest.fn(),
      stopAutoRefresh: jest.fn(),
      signOut: jest.fn(),
    },
  },
}));

function session(id: string): Session {
  return {
    access_token: 'fixture-access',
    refresh_token: 'fixture-refresh',
    expires_in: 3600,
    token_type: 'bearer',
    user: {
      id,
      aud: 'authenticated',
      created_at: '2026-12-19T10:00:00Z',
      app_metadata: {},
      user_metadata: {},
    },
  };
}
const a = session('10000000-0000-4000-8000-000000000001');
const b = session('20000000-0000-4000-8000-000000000001');
function ScopeProbe() {
  const { session: current } = useAuth();
  return <Text testID="database-scope">{databaseForUser(current?.user.id ?? null)}</Text>;
}
beforeEach(() => {
  jest.clearAllMocks();
  mockChange = undefined;
  jest.mocked(initialSession).mockResolvedValue(a);
});

it('aguarda as gravações antes de trocar o banco de uma conta por outra', async () => {
  await render(
    <AuthProvider>
      <ScopeProbe />
    </AuthProvider>,
  );
  await screen.findByText(databaseForUser(a.user.id));
  let release!: () => void;
  const unregister = registerWriteQueue({
    flush: () =>
      new Promise<void>((resolve) => {
        release = resolve;
      }),
  });
  try {
    await act(async () => {
      mockChange?.('SIGNED_IN', b);
      await Promise.resolve();
    });
    expect(screen.getByTestId('database-scope').props.children).toBe(databaseForUser(a.user.id));
    await act(async () => {
      release();
    });
    await waitFor(() =>
      expect(screen.getByTestId('database-scope').props.children).toBe(databaseForUser(b.user.id)),
    );
  } finally {
    unregister();
  }
});

it('bloqueia a troca após falha de gravação e permite repetir sem perder o espaço anterior', async () => {
  await render(
    <AuthProvider>
      <ScopeProbe />
    </AuthProvider>,
  );
  await screen.findByText(databaseForUser(a.user.id));
  const flush = jest
    .fn()
    .mockRejectedValueOnce(new Error('disk full'))
    .mockResolvedValue(undefined);
  const unregister = registerWriteQueue({ flush });
  try {
    await act(async () => {
      mockChange?.('SIGNED_IN', b);
      await Promise.resolve();
    });
    expect(await screen.findByText(/Não foi possível guardar todas as alterações/)).toBeTruthy();
    expect(screen.getByTestId('database-scope').props.children).toBe(databaseForUser(a.user.id));
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar novamente' }));
    await waitFor(() =>
      expect(screen.getByTestId('database-scope').props.children).toBe(databaseForUser(b.user.id)),
    );
  } finally {
    unregister();
  }
});

it('logout retorna ao banco local e não mantém o banco da conta na seleção ativa', async () => {
  await render(
    <AuthProvider>
      <ScopeProbe />
    </AuthProvider>,
  );
  await screen.findByText(databaseForUser(a.user.id));
  await act(async () => {
    mockChange?.('SIGNED_OUT', null);
    await Promise.resolve();
  });
  await waitFor(() =>
    expect(screen.getByTestId('database-scope').props.children).toBe('escreva-local-v1.db'),
  );
});
