import { useEffect, useState } from 'react';
import * as Linking from 'expo-linking';
import { useRouter } from 'expo-router';
import { supabase } from './client';
import { useAuth } from './AuthProvider';
import { consumeAuthCallback } from './callback';
import { Button, Header, Screen, Text } from '@/shared/components/ui';
import { userMessage } from '@/core/errors';

export function CallbackScreen() {
  const url = Linking.useURL();
  const auth = useAuth();
  const router = useRouter();
  const [result, setResult] = useState<{ url: string; error: string; done: boolean }>();
  const error = result?.url === url ? result.error : '';
  const done = result?.url === url && result.done;
  useEffect(() => {
    if (!url || !supabase) return;
    const client = supabase;
    let active = true;
    void consumeAuthCallback(client, url)
      .then(() => {
        if (active) setResult({ url, error: '', done: true });
      })
      .catch((failure: unknown) => {
        if (active)
          setResult({
            url,
            done: false,
            error: userMessage(
              failure,
              'Este link expirou, já foi usado ou foi aberto em outro dispositivo. Peça um novo e-mail pelo aplicativo.',
            ),
          });
      });
    return () => {
      active = false;
    };
  }, [url]);
  return (
    <Screen topInset={false}>
      <Header title="Confirmação da conta" />
      {error ? (
        <Text accessibilityRole="alert">{error}</Text>
      ) : (
        <Text>{done ? 'Link confirmado.' : 'Confirmando seu link…'}</Text>
      )}
      {done && (
        <Button
          label={auth.recovering ? 'Definir nova senha' : 'Abrir meu espaço'}
          onPress={() => router.replace(auth.recovering ? '/nova-senha' : '/')}
        />
      )}
      {error && <Button label="Pedir um novo link" onPress={() => router.replace('/entrar')} />}
    </Screen>
  );
}
