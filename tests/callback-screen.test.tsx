import { StrictMode } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { CallbackScreen } from '@/features/auth/CallbackScreen';
import { supabase } from '@/features/auth/client';

let mockUrl = '';
let mockRecovering = false;
const mockReplace = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ replace: mockReplace }) }));
jest.mock('expo-linking', () => ({ useURL: () => mockUrl }));
jest.mock('@/features/auth/AuthProvider', () => ({
  useAuth: () => ({ recovering: mockRecovering }),
}));
jest.mock('@/features/auth/client', () => ({
  supabase: { auth: { exchangeCodeForSession: jest.fn() } },
}));
jest.mock('@expo/vector-icons/Feather', () => () => null);
const user = {
  id: '10000000-0000-4000-8000-000000000001',
  aud: 'authenticated',
  app_metadata: {},
  user_metadata: {},
  created_at: '2026-12-19T10:00:00Z',
};
const result = {
  data: {
    user,
    session: {
      access_token: 'fixture',
      refresh_token: 'fixture',
      expires_in: 3600,
      token_type: 'bearer' as const,
      user,
    },
  },
  error: null,
};
let sequence = 0;
beforeEach(() => {
  jest.clearAllMocks();
  mockRecovering = false;
  mockUrl = `escreva://auth/callback?code=callback-${++sequence}`;
  jest.mocked(supabase!.auth.exchangeCodeForSession).mockResolvedValue(result);
});

it('confirma mesmo quando StrictMode remonta os efeitos', async () => {
  await render(
    <StrictMode>
      <CallbackScreen />
    </StrictMode>,
  );
  expect(await screen.findByText('Link confirmado.')).toBeTruthy();
  expect(supabase!.auth.exchangeCodeForSession).toHaveBeenCalledTimes(1);
});

it('remontar a tela durante a troca de banco não consome o código novamente', async () => {
  let release!: () => void;
  jest.mocked(supabase!.auth.exchangeCodeForSession).mockImplementationOnce(async () => {
    await new Promise<void>((resolve) => {
      release = resolve;
    });
    return result;
  });
  const first = await render(<CallbackScreen />);
  await waitFor(() => expect(supabase!.auth.exchangeCodeForSession).toHaveBeenCalledTimes(1));
  await first.unmount();
  await render(<CallbackScreen />);
  release();
  expect(await screen.findByText('Link confirmado.')).toBeTruthy();
  expect(supabase!.auth.exchangeCodeForSession).toHaveBeenCalledTimes(1);
});

it('recuperação confirmada continua na tela de nova senha', async () => {
  mockRecovering = true;
  await render(<CallbackScreen />);
  await fireEvent.press(await screen.findByRole('button', { name: 'Definir nova senha' }));
  expect(mockReplace).toHaveBeenCalledWith('/nova-senha');
});
