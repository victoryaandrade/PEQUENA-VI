import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import {
  DarkTheme,
  DefaultTheme,
  Stack,
  ThemeProvider as NavigationTheme,
  type ErrorBoundaryProps,
} from 'expo-router';
import { SQLiteProvider } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import { Lora_400Regular } from '@expo-google-fonts/lora/400Regular';
import { Lora_500Medium } from '@expo-google-fonts/lora/500Medium';
import { DMSans_400Regular } from '@expo-google-fonts/dm-sans/400Regular';
import { DMSans_500Medium } from '@expo-google-fonts/dm-sans/500Medium';
import { DMSans_600SemiBold } from '@expo-google-fonts/dm-sans/600SemiBold';
import { migrateDatabase } from '@/core/database/migrate';
import { WorkspaceProvider } from '@/features/workspace/WorkspaceProvider';
import { fonts, ThemeProvider, useTheme } from '@/shared/theme/ThemeProvider';

void SplashScreen.preventAutoHideAsync().catch(() => undefined);

// Mantém as abas sob os formulários abertos diretamente por link externo.
export const unstable_settings = { anchor: '(tabs)' };

export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  const [retrying, setRetrying] = useState(false);
  return (
    <View
      style={{
        flex: 1,
        padding: 32,
        gap: 24,
        justifyContent: 'center',
        backgroundColor: '#F7F3ED',
      }}
    >
      <Text accessibilityRole="header" style={{ fontSize: 26, color: '#493630' }}>
        Vamos abrir seu espaço novamente
      </Text>
      <Text style={{ fontSize: 16, color: '#493630' }}>
        O Pequena Vi encontrou uma dificuldade. Seus dados existentes foram preservados.
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: retrying }}
        disabled={retrying}
        onPress={() => {
          setRetrying(true);
          void retry().finally(() => setRetrying(false));
        }}
        style={{ backgroundColor: '#493630', padding: 18, borderRadius: 12 }}
      >
        <Text style={{ color: '#FFFCF8', textAlign: 'center' }}>Tentar novamente</Text>
      </Pressable>
    </View>
  );
}

function Navigation() {
  const { colors, dark } = useTheme();
  const base = dark ? DarkTheme : DefaultTheme;
  return (
    <NavigationTheme
      value={{
        ...base,
        colors: {
          ...base.colors,
          primary: colors.accent,
          background: colors.background,
          card: colors.background,
          text: colors.text,
          border: colors.border,
        },
      }}
    >
      <StatusBar style={dark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShadowVisible: false,
          headerTintColor: colors.text,
          headerStyle: { backgroundColor: colors.background },
          headerTitleStyle: { fontFamily: fonts.title },
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="novo-livro" options={{ title: 'Novo livro', presentation: 'modal' }} />
        <Stack.Screen name="livro/[id]" options={{ title: 'Livro' }} />
        <Stack.Screen
          name="ideia/[id]"
          options={{ title: 'Guardar uma ideia', presentation: 'modal' }}
        />
      </Stack>
    </NavigationTheme>
  );
}

export default function RootLayout() {
  const [loaded, error] = useFonts({
    Lora_400Regular,
    Lora_500Medium,
    DMSans_400Regular,
    DMSans_500Medium,
    DMSans_600SemiBold,
  });
  useEffect(() => {
    if (loaded || error) void SplashScreen.hideAsync();
  }, [loaded, error]);
  if (error) throw error;
  if (!loaded) return null;
  return (
    <SQLiteProvider databaseName="escreva-local-v1.db" onInit={migrateDatabase}>
      <WorkspaceProvider>
        <ThemeProvider>
          <Navigation />
        </ThemeProvider>
      </WorkspaceProvider>
    </SQLiteProvider>
  );
}
