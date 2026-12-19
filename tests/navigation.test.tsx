import { Alert, Text } from 'react-native';
import { Slot, useTheme as useNavigationTheme } from 'expo-router';
import {
  act,
  fireEvent,
  renderRouter,
  screen,
  testRouter,
  waitFor,
} from 'expo-router/testing-library';
import type { Book, Idea, Preferences } from '@/shared/types/workspace';
import { createDraftRepository } from './helpers/drafts';

// Persistência e recursos nativos são substituídos; Router, layouts e hooks de
// navegação são os mesmos da aplicação, inclusive useFormExit.
jest.mock('@/features/workspace/WorkspaceProvider', () => ({
  WorkspaceProvider: ({ children }: { children: import('react').ReactNode }) => children,
  useWorkspace: () => mockWorkspace,
}));
jest.mock('expo-sqlite', () => ({
  SQLiteProvider: ({ children }: { children: import('react').ReactNode }) => children,
}));
jest.mock('expo-font', () => ({
  useFonts: () => [true, null],
  isLoaded: () => true,
  loadAsync: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('expo-splash-screen', () => ({
  preventAutoHideAsync: jest.fn().mockResolvedValue(undefined),
  hideAsync: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('@expo/vector-icons/Feather', () => () => null);

const book: Book = {
  id: 'livro-teste',
  title: 'Livro de teste',
  synopsis: 'Sinopse de teste.',
  color: 'forest',
  createdAt: '2026-12-18T12:00:00.000Z',
  updatedAt: '2026-12-18T12:00:00.000Z',
};
const idea: Idea = {
  id: 'ideia-teste',
  title: 'Ideia de teste',
  body: 'Texto da ideia de teste.',
  favorite: false,
  createdAt: book.createdAt,
  updatedAt: book.updatedAt,
};
const mockWorkspace = {
  books: [book],
  ideas: [idea],
  drafts: [],
  repository: createDraftRepository(),
  preferences: { theme: 'light', textSize: 'regular' } as Preferences,
  saveBook: jest.fn().mockResolvedValue(undefined),
  saveIdea: jest.fn().mockResolvedValue(undefined),
  favoriteIdea: jest.fn().mockResolvedValue(undefined),
  removeIdea: jest.fn().mockResolvedValue(undefined),
  setPreferences: jest.fn().mockResolvedValue(undefined),
};

beforeEach(() => {
  jest.clearAllMocks();
  mockWorkspace.preferences = { theme: 'light', textSize: 'regular' };
  mockWorkspace.saveBook.mockReset().mockResolvedValue(undefined);
  mockWorkspace.saveIdea.mockReset().mockResolvedValue(undefined);
  jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
});

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

describe('rotas reais de livros e ideias', () => {
  it.each([
    ['/novo-livro', 'Título do livro', ''],
    ['/livro/livro-teste', 'Título do livro', book.title],
    ['/ideia/nova', 'Sua ideia', ''],
    ['/ideia/ideia-teste', 'Sua ideia', idea.body],
  ])('abre %s por link com parâmetros e contexto corretos', async (url, label, value) => {
    await renderRouter('src/app', { initialUrl: url });
    expect(screen.getByLabelText(label).props.value).toBe(value);
    expect(screen).toHavePathname(url);
    expect(testRouter.canGoBack()).toBe(true);
  });

  it('cria livro a partir da biblioteca e retorna após salvar', async () => {
    await renderRouter('src/app', { initialUrl: '/biblioteca' });
    await fireEvent.press(screen.getByRole('button', { name: 'Criar livro' }));
    expect(screen).toHavePathname('/novo-livro');
    await fireEvent.changeText(screen.getByLabelText('Título do livro'), 'Novo livro de teste');
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar livro' }));
    await waitFor(() => expect(screen).toHavePathname('/biblioteca'));
    expect(mockWorkspace.saveBook).toHaveBeenCalledWith(
      { title: 'Novo livro de teste', synopsis: '', color: 'clay' },
      undefined, 'book:new',
    );
    expect(Alert.alert).not.toHaveBeenCalled();
  });

  it('edita o livro selecionado e retorna à biblioteca', async () => {
    await renderRouter('src/app', { initialUrl: '/biblioteca' });
    await fireEvent.press(screen.getByRole('button', { name: `Abrir livro ${book.title}` }));
    expect(screen).toHavePathname(`/livro/${book.id}`);
    await fireEvent.changeText(screen.getByLabelText('Título do livro'), 'Título revisado');
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar livro' }));
    await waitFor(() => expect(screen).toHavePathname('/biblioteca'));
    expect(mockWorkspace.saveBook).toHaveBeenCalledWith(
      { title: 'Título revisado', synopsis: book.synopsis, color: book.color },
      book, `book:${book.id}`,
    );
  });

  it('cria uma ideia independente e retorna à central', async () => {
    await renderRouter('src/app', { initialUrl: '/ideias' });
    await fireEvent.press(screen.getByRole('button', { name: 'Registrar ideia' }));
    expect(screen).toHavePathname('/ideia/nova');
    await fireEvent.changeText(screen.getByLabelText('Sua ideia'), 'Uma nova cena de teste.');
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar ideia' }));
    await waitFor(() => expect(screen).toHavePathname('/ideias'));
    expect(mockWorkspace.saveIdea).toHaveBeenCalledWith(
      { title: '', body: 'Uma nova cena de teste.' },
      undefined, 'idea:nova',
    );
    expect(Alert.alert).not.toHaveBeenCalled();
  });

  it('edita a ideia selecionada e retorna à central', async () => {
    await renderRouter('src/app', { initialUrl: '/ideias' });
    await fireEvent.press(screen.getByRole('button', { name: `Editar ideia ${idea.title}` }));
    expect(screen).toHavePathname(`/ideia/${idea.id}`);
    await fireEvent.changeText(screen.getByLabelText('Sua ideia'), 'Texto revisado de teste.');
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar ideia' }));
    await waitFor(() => expect(screen).toHavePathname('/ideias'));
    expect(mockWorkspace.saveIdea).toHaveBeenCalledWith(
      { title: idea.title, body: 'Texto revisado de teste.' },
      idea, `idea:${idea.id}`,
    );
  });

  it('preserva alterações ao cancelar e permite descartá-las uma única vez', async () => {
    await renderRouter('src/app', { initialUrl: '/ideia/nova' });
    await fireEvent.changeText(screen.getByLabelText('Sua ideia'), 'Rascunho ainda não salvo.');
    await testRouter.back();
    expect(Alert.alert).toHaveBeenCalledTimes(1);
    expect(Alert.alert).toHaveBeenLastCalledWith(
      'Sair sem salvar?',
      expect.any(String),
      expect.arrayContaining([
        expect.objectContaining({ text: 'Continuar escrevendo', style: 'cancel' }),
      ]),
    );
    expect(screen).toHavePathname('/ideia/nova');
    expect(screen.getByDisplayValue('Rascunho ainda não salvo.')).toBeTruthy();
    // Cancelar o alerta nativo não dispara uma ação: uma nova tentativa deve continuar protegida.
    await testRouter.back();
    expect(Alert.alert).toHaveBeenCalledTimes(2);
    const buttons = jest.mocked(Alert.alert).mock.lastCall?.[2];
    const discard = buttons?.find((button) => button.text === 'Descartar alterações');
    expect(discard?.onPress).toEqual(expect.any(Function));
    await act(() => discard?.onPress?.());
    expect(screen).toHavePathname('/');
    expect(Alert.alert).toHaveBeenCalledTimes(2);
  });

  it('mantém a proteção de saída quando o salvamento falha', async () => {
    mockWorkspace.saveBook.mockRejectedValueOnce(new Error('disk full'));
    await renderRouter('src/app', { initialUrl: '/novo-livro' });
    await fireEvent.changeText(screen.getByLabelText('Título do livro'), 'Título preservado');
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar livro' }));
    expect(await screen.findByText(/Não foi possível salvar/)).toBeTruthy();
    expect(screen.getByDisplayValue('Título preservado')).toBeTruthy();
    await testRouter.back();
    expect(Alert.alert).toHaveBeenCalledTimes(1);
    expect(screen).toHavePathname('/novo-livro');
  });

  it.each([
    ['/novo-livro', 'Título do livro', 'Salvar livro', '/biblioteca'],
    ['/ideia/nova', 'Sua ideia', 'Guardar ideia', '/ideias'],
  ])(
    'retorna ao destino seguro ao salvar %s sem histórico',
    async (url, label, save, destination) => {
      // Exercita a alternativa defensiva do hook em um layout sem âncora/histórico.
      await renderRouter(
        { appDir: 'src/app', overrides: { _layout: () => <Slot /> } },
        { initialUrl: url },
      );
      expect(testRouter.canGoBack()).toBe(false);
      await fireEvent.changeText(screen.getByLabelText(label), 'Conteúdo de teste');
      await fireEvent.press(screen.getByRole('button', { name: save }));
      await waitFor(() => expect(screen).toHavePathname(destination));
      expect(Alert.alert).not.toHaveBeenCalled();
    },
  );

  it.each([
    ['/livro/ausente', 'Livro não encontrado'],
    ['/ideia/ausente', 'Ideia não encontrada'],
  ])('trata o identificador ausente em %s sem erro de contexto', async (url, message) => {
    await renderRouter('src/app', { initialUrl: url });
    expect(screen.getByText(message)).toBeTruthy();
  });
});

describe('layouts e contexto compartilhado', () => {
  it.each([
    ['/', 'Seu espaço de escrita'],
    ['/biblioteca', 'Histórias que levam a sua assinatura.'],
    ['/ideias', 'Guarde agora. Descubra o que nasce depois.'],
    ['/audios', 'Às vezes, uma história começa pela voz.'],
    ['/perfil', 'Deixe a escrita confortável para você.'],
  ])('navega para a aba %s com o layout de produção', async (url, text) => {
    await renderRouter('src/app');
    await testRouter.navigate(url);
    expect(screen.getByText(text)).toBeTruthy();
    expect(screen).toHavePathname(url);
  });

  it.each([
    ['light', '#F7F3ED', '#493630'],
    ['dark', '#211C19', '#F4EAE0'],
  ] as const)(
    'aplica o tema %s ao mesmo contexto usado pelo Router',
    async (theme, background, ink) => {
      mockWorkspace.preferences = { theme, textSize: 'regular' };
      function ThemeProbe() {
        const { colors } = useNavigationTheme();
        return (
          <Text>
            {String(colors.background)}/{String(colors.text)}
          </Text>
        );
      }
      await renderRouter(
        { appDir: 'src/app', overrides: { diagnostico: ThemeProbe } },
        { initialUrl: '/diagnostico' },
      );
      expect(screen.getByText(`${background}/${ink}`)).toBeTruthy();
    },
  );

  it('mostra a indisponibilidade de capítulos, cujas rotas ainda não existem', async () => {
    await renderRouter('src/app', { initialUrl: '/capitulo/novo' });
    expect(screen.getByText('Esta página não está disponível.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Ir para o início' }));
    expect(screen).toHavePathname('/');
  });
});
