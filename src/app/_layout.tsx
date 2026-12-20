import { useEffect, useState } from 'react';
import { AppState, Pressable, Text, View } from 'react-native';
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
import { flushPendingWrites } from '@/core/database/WriteQueue';
import { AuthProvider, useAuth } from '@/features/auth/AuthProvider';
import { SyncProvider } from '@/features/sync/SyncProvider';
import { databaseForUser } from '@/core/database/scope';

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
  const { session } = useAuth();
  const [writeFailed, setWriteFailed] = useState(false);
  async function flush() {
    try {
      await flushPendingWrites();
      setWriteFailed(false);
    } catch {
      setWriteFailed(true);
    }
  }
  useEffect(() => {
    const listener = AppState.addEventListener('change', (state) => {
      if (state !== 'active') void flush();
    });
    return () => listener.remove();
  }, []);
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
      {writeFailed && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Tentar guardar alterações pendentes"
          onPress={() => {
            void flush();
          }}
          style={{ padding: 16, backgroundColor: colors.quiet }}
        >
          <Text style={{ color: colors.text }}>
            Há alterações pendentes. Toque para tentar guardar novamente.
          </Text>
        </Pressable>
      )}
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
        <Stack.Screen name="capitulos/[bookId]" options={{ title: 'Capítulos' }} />
        <Stack.Screen name="capitulo/[id]" options={{ title: 'Escrever' }} />
        <Stack.Screen name="planejamento/[bookId]" options={{ title: 'Planejamento' }} />
        <Stack.Screen name="personalizar/[bookId]" options={{ title: 'Personalizar' }} />
        <Stack.Screen name="previa/[bookId]" options={{ title: 'Prévia e exportação' }} />
        <Stack.Screen name="historico/[kind]/[id]" options={{ title: 'Histórico' }} />
        <Stack.Screen name="lixeira" options={{ title: 'Lixeira' }} />
        <Stack.Screen name="rascunhos" options={{ title: 'Rascunhos' }} />
        <Stack.Screen name="preferencias" options={{ title: 'Preferências de escrita' }} />
        <Stack.Screen name="entrar" options={{ title: 'Entrar' }} />
        <Stack.Protected guard={!!session}>
          <Stack.Screen name="conta" options={{ title: 'Minha conta' }} />
          <Stack.Screen name="nova-senha" options={{ title: 'Nova senha' }} />
        </Stack.Protected>
        <Stack.Screen name="auth/callback" options={{ title: 'Confirmar conta' }} />
        <Stack.Screen name="sincronizacao" options={{ title: 'Sincronização' }} />
        <Stack.Screen
          name="ideia/[id]"
          options={{ title: 'Guardar uma ideia', presentation: 'modal' }}
        />
      </Stack>
    </NavigationTheme>
  );
}

function ScopedWorkspace() {
  const { session } = useAuth();
  const ownerId = session?.user.id;
  return (
    <SQLiteProvider
      key={ownerId ?? 'local'}
      databaseName={databaseForUser(ownerId ?? null)}
      onInit={migrateDatabase}
    >
      <WorkspaceProvider ownerId={ownerId}>
        <ThemeProvider>
          <SyncProvider>
            <Navigation />
          </SyncProvider>
        </ThemeProvider>
      </WorkspaceProvider>
    </SQLiteProvider>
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
    <AuthProvider>
      <ScopedWorkspace />
    </AuthProvider>
  );
}
