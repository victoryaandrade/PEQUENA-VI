import { createContext, useContext, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import { useWorkspace } from '@/features/workspace/WorkspaceProvider';

const light = {
  background: '#F7F3ED',
  surface: '#FFFCF8',
  text: '#493630',
  secondary: '#75645B',
  border: '#DDD1C4',
  accent: '#955D48',
  accentSoft: '#EFE1D7',
  buttonText: '#FFFCF8',
  quiet: '#E8DED2',
  success: '#48604A',
  danger: '#A33933',
};
const dark: typeof light = {
  background: '#211C19',
  surface: '#2D2521',
  text: '#F4EAE0',
  secondary: '#C6B4A6',
  border: '#514239',
  accent: '#E0AF94',
  accentSoft: '#443128',
  buttonText: '#211C19',
  quiet: '#362C26',
  success: '#B1CAA5',
  danger: '#FFB4A8',
};
export const fonts = {
  title: 'Lora_500Medium',
  reading: 'Lora_400Regular',
  body: 'DMSans_400Regular',
  medium: 'DMSans_500Medium',
  strong: 'DMSans_600SemiBold',
};
const Context = createContext({ colors: light, dark: false, largeText: false });

export function ThemeProvider({ children }: { children: ReactNode }) {
  const { preferences } = useWorkspace();
  const system = useColorScheme();
  const isDark =
    preferences.theme === 'dark' || (preferences.theme === 'system' && system === 'dark');
  return (
    <Context.Provider
      value={{
        colors: isDark ? dark : light,
        dark: isDark,
        largeText: preferences.textSize === 'large',
      }}
    >
      {children}
    </Context.Provider>
  );
}
export const useTheme = () => useContext(Context);
