import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { useWorkspace } from '@/features/workspace/WorkspaceProvider';
import { ProfileScreen } from '@/features/profile/ProfileScreen';

jest.mock('@/features/workspace/WorkspaceProvider', () => ({ useWorkspace: jest.fn() }));
jest.mock('@expo/vector-icons/Feather', () => () => null);

it('salva a preferência de tema e confirma apenas depois da persistência', async () => {
  const save = jest.fn().mockResolvedValue(undefined);
  (useWorkspace as jest.Mock).mockReturnValue({
    books: [],
    ideas: [],
    preferences: { theme: 'system', textSize: 'regular' },
    setPreferences: save,
  });
  await render(<ProfileScreen />);
  await fireEvent.press(screen.getByRole('radio', { name: 'Leitura à noite' }));
  await waitFor(() => expect(save).toHaveBeenCalledWith({ theme: 'dark', textSize: 'regular' }));
  expect(await screen.findByText('Preferência salva neste dispositivo.')).toBeTruthy();
});

it('explica uma falha de preferência sem anunciar sucesso', async () => {
  (useWorkspace as jest.Mock).mockReturnValue({
    books: [],
    ideas: [],
    preferences: { theme: 'system', textSize: 'regular' },
    setPreferences: jest.fn().mockRejectedValue(new Error('disk')),
  });
  await render(<ProfileScreen />);
  await fireEvent.press(screen.getByRole('radio', { name: 'Ampliado' }));
  expect(await screen.findByText('Não foi possível salvar. Tente novamente.')).toBeTruthy();
  expect(screen.queryByText('Preferência salva neste dispositivo.')).toBeNull();
});
