import { renderRouter, screen } from 'expo-router/testing-library';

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

const mockWorkspace = {
  books: [],
  ideas: [],
  preferences: { theme: 'light', textSize: 'regular' },
  saveBook: jest.fn().mockResolvedValue(undefined),
  saveIdea: jest.fn().mockResolvedValue(undefined),
  favoriteIdea: jest.fn().mockResolvedValue(undefined),
  removeIdea: jest.fn().mockResolvedValue(undefined),
  setPreferences: jest.fn().mockResolvedValue(undefined),
};

it('abre o formulário de livro na árvore real do Expo Router', async () => {
  await renderRouter('src/app', { initialUrl: '/novo-livro' });
  expect(screen.getByLabelText('Título do livro')).toBeTruthy();
  expect(screen).toHavePathname('/novo-livro');
});
