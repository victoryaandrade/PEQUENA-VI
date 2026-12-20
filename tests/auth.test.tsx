import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { AuthScreen } from '@/features/auth/AuthScreen';
import { supabase } from '@/features/auth/client';

jest.mock('expo-router', () => ({
  useRouter: () => ({ replace: jest.fn() }),
  Redirect: () => null,
}));
jest.mock('expo-linking', () => ({ createURL: (path: string) => `escreva://${path}` }));
jest.mock('@expo/vector-icons/Feather', () => () => null);
jest.mock('@/features/auth/client', () => ({
  supabase: {
    auth: {
      signInWithPassword: jest.fn(),
      signUp: jest.fn(),
      resetPasswordForEmail: jest.fn(),
      resend: jest.fn(),
    },
  },
}));

beforeEach(() => {
  jest.clearAllMocks();
  const user = {
    id: '10000000-0000-4000-8000-000000000001',
    aud: 'authenticated',
    email: 'conta@example.com',
    app_metadata: {},
    user_metadata: {},
    created_at: '2026-12-19T10:00:00Z',
  };
  jest.mocked(supabase!.auth.signInWithPassword).mockResolvedValue({
    data: {
      user,
      session: {
        access_token: 'fixture-access',
        refresh_token: 'fixture-refresh',
        expires_in: 3600,
        token_type: 'bearer',
        user,
      },
    },
    error: null,
  });
  jest
    .mocked(supabase!.auth.signUp)
    .mockResolvedValue({ data: { user: null, session: null }, error: null });
  jest.mocked(supabase!.auth.resetPasswordForEmail).mockResolvedValue({ data: {}, error: null });
});

it('valida credenciais antes de chamar Auth e envia a senha somente ao SDK', async () => {
  await render(<AuthScreen />);
  await fireEvent.changeText(screen.getByLabelText('E-mail'), 'email inválido');
  await fireEvent.changeText(screen.getByLabelText('Senha'), 'senha-de-teste');
  await fireEvent.press(screen.getByRole('button', { name: 'Entrar' }));
  expect(await screen.findByText('Informe um e-mail válido.')).toBeTruthy();
  expect(supabase!.auth.signInWithPassword).not.toHaveBeenCalled();
  await fireEvent.changeText(screen.getByLabelText('E-mail'), 'conta@example.com');
  await fireEvent.press(screen.getByRole('button', { name: 'Entrar' }));
  await waitFor(() =>
    expect(supabase!.auth.signInWithPassword).toHaveBeenCalledWith({
      email: 'conta@example.com',
      password: 'senha-de-teste',
    }),
  );
  await waitFor(() => expect(screen.getByLabelText('Senha').props.value).toBe(''));
});

it('cadastro usa confirmação real por callback PKCE e não anuncia uma sessão fictícia', async () => {
  await render(<AuthScreen />);
  await fireEvent.press(screen.getByRole('button', { name: 'Criar uma conta' }));
  await fireEvent.changeText(screen.getByLabelText('Seu nome'), 'Nome de teste');
  await fireEvent.changeText(screen.getByLabelText('E-mail'), 'conta@example.com');
  await fireEvent.changeText(screen.getByLabelText('Senha'), 'senha-de-teste');
  await fireEvent.press(screen.getByRole('button', { name: 'Criar conta' }));
  await waitFor(() =>
    expect(supabase!.auth.signUp).toHaveBeenCalledWith({
      email: 'conta@example.com',
      password: 'senha-de-teste',
      options: {
        emailRedirectTo: 'escreva://auth/callback',
        data: { display_name: 'Nome de teste' },
      },
    }),
  );
  expect(await screen.findByText(/Verifique seu e-mail para confirmar/)).toBeTruthy();
});

it('recuperação usa o serviço e informa a confirmação sem revelar se um e-mail tem conta', async () => {
  await render(<AuthScreen />);
  await fireEvent.changeText(screen.getByLabelText('E-mail'), 'conta@example.com');
  await fireEvent.press(screen.getByRole('button', { name: 'Esqueci minha senha' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Enviar link de recuperação' }));
  await waitFor(() =>
    expect(supabase!.auth.resetPasswordForEmail).toHaveBeenCalledWith('conta@example.com', {
      redirectTo: 'escreva://auth/callback',
    }),
  );
  expect(await screen.findByText(/Se este e-mail tiver uma conta/)).toBeTruthy();
});
