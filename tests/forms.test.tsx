import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { useWorkspace } from '@/features/workspace/WorkspaceProvider';
import { BookFormScreen } from '@/features/books/BookFormScreen';
import { IdeaFormScreen } from '@/features/ideas/IdeaFormScreen';
import { createDraftRepository } from './helpers/drafts';

const mockFinish = jest.fn();
jest.mock('@/shared/hooks/useFormExit', () => ({ useFormExit: () => mockFinish }));
jest.mock('@/features/workspace/WorkspaceProvider', () => ({ useWorkspace: jest.fn() }));
jest.mock('expo-router', () => ({
  useLocalSearchParams: jest.fn(() => ({ id: 'nova' })),
  useRouter: () => ({ push: jest.fn() }),
}));
jest.mock('@expo/vector-icons/Feather', () => () => null);

const mockSaveBook = jest.fn();
const mockSaveIdea = jest.fn();
beforeEach(() => {
  jest.clearAllMocks();
  (useWorkspace as jest.Mock).mockReturnValue({
    books: [],
    ideas: [],
    drafts: [],
    repository: createDraftRepository(),
    saveBook: mockSaveBook,
    saveIdea: mockSaveIdea,
  });
  mockSaveBook.mockResolvedValue(undefined);
  mockSaveIdea.mockResolvedValue(undefined);
});

describe('criação local', () => {
  it('salva um livro válido antes de fechar o formulário', async () => {
    const { useLocalSearchParams } = jest.requireMock('expo-router');
    useLocalSearchParams.mockReturnValue({});
    await render(<BookFormScreen />);
    await fireEvent.changeText(screen.getByLabelText('Título do livro'), '  Meu primeiro livro  ');
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar livro' }));
    await waitFor(() =>
      expect(mockSaveBook).toHaveBeenCalledWith(
        { title: 'Meu primeiro livro', synopsis: '', color: 'clay' },
        undefined,
        'book:new',
      ),
    );
    await waitFor(() => expect(mockFinish).toHaveBeenCalledTimes(1));
  });
  it('exibe a validação e mantém o formulário aberto se o título estiver vazio', async () => {
    const { useLocalSearchParams } = jest.requireMock('expo-router');
    useLocalSearchParams.mockReturnValue({});
    await render(<BookFormScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar livro' }));
    expect(await screen.findByText('Dê um título ao seu livro.')).toBeTruthy();
    expect(mockSaveBook).not.toHaveBeenCalled();
  });
  it('preserva o texto e permite repetir o salvamento após falha', async () => {
    const { useLocalSearchParams } = jest.requireMock('expo-router');
    useLocalSearchParams.mockReturnValue({ id: 'nova' });
    mockSaveIdea.mockRejectedValueOnce(new Error('disk full'));
    await render(<IdeaFormScreen />);
    await fireEvent.changeText(screen.getByLabelText('Sua ideia'), 'O começo de uma história');
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar ideia' }));
    expect(await screen.findByText(/Não foi possível salvar/)).toBeTruthy();
    expect(screen.getByDisplayValue('O começo de uma história')).toBeTruthy();
    expect(mockFinish).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar ideia' }));
    await waitFor(() => expect(mockFinish).toHaveBeenCalledTimes(1));
    expect(mockSaveIdea).toHaveBeenCalledTimes(2);
  });
});
