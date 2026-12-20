import { useState } from 'react';
import { Redirect, useRouter } from 'expo-router';
import * as Linking from 'expo-linking';
import { z } from 'zod';
import { supabase } from './client';
import { useAuth } from './AuthProvider';
import { authFailure } from './errors';
import { Button, Field, Header, Screen, Text } from '@/shared/components/ui';
import { Feedback } from '@/shared/components/forms';
import { useAction } from '@/shared/hooks/useAction';
import { UserFacingError } from '@/core/errors';
import { flushPendingWrites } from '@/core/database/WriteQueue';

export function AuthScreen() {
  const auth = useAuth();
  const router = useRouter();
  const [mode, setMode] = useState<'login' | 'signup' | 'reset'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const action = useAction();
  if (auth.session) return <Redirect href="/conta" />;
  async function submit() {
    if (!supabase)
      throw new UserFacingError('Configure o Supabase em .env.local para usar sua conta.');
    const parsed = z.email().safeParse(email.trim());
    if (!parsed.success) throw new UserFacingError('Informe um e-mail válido.');
    if (mode !== 'reset' && password.length < 8)
      throw new UserFacingError('Use uma senha com pelo menos 8 caracteres.');
    const redirectTo = Linking.createURL('auth/callback');
    await flushPendingWrites();
    if (mode === 'login') {
      const { error } = await supabase.auth.signInWithPassword({ email: parsed.data, password });
      authFailure(error);
    } else if (mode === 'signup') {
      const { error } = await supabase.auth.signUp({
        email: parsed.data,
        password,
        options: { emailRedirectTo: redirectTo, data: { display_name: name.trim().slice(0, 160) } },
      });
      authFailure(error);
    } else {
      const { error } = await supabase.auth.resetPasswordForEmail(parsed.data, { redirectTo });
      authFailure(error);
    }
    setPassword('');
  }
  return (
    <Screen topInset={false}>
      <Header
        title={
          mode === 'login'
            ? 'Entre no seu espaço'
            : mode === 'signup'
              ? 'Sua conta no Pequena Vi'
              : 'Recuperar senha'
        }
        subtitle="Sua escrita continua disponível sem internet após o primeiro acesso."
      />
      <Feedback {...action} />
      {mode === 'signup' && (
        <Field
          label="Seu nome"
          value={name}
          onChangeText={setName}
          maxLength={160}
          editable={!action.busy}
        />
      )}
      <Field
        label="E-mail"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        maxLength={254}
        editable={!action.busy}
      />
      {mode !== 'reset' && (
        <Field
          label="Senha"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
          maxLength={128}
          editable={!action.busy}
        />
      )}
      <Button
        label={
          mode === 'login'
            ? 'Entrar'
            : mode === 'signup'
              ? 'Criar conta'
              : 'Enviar link de recuperação'
        }
        loading={action.busy}
        onPress={() => {
          void action.run(
            submit,
            mode === 'signup'
              ? 'Verifique seu e-mail para confirmar o cadastro. Abra o link neste dispositivo.'
              : mode === 'reset'
                ? 'Se este e-mail tiver uma conta, você receberá um link. Abra-o neste dispositivo.'
                : 'Acesso confirmado.',
          );
        }}
      />
      <Button
        label={mode === 'signup' ? 'Já tenho uma conta' : 'Criar uma conta'}
        variant="secondary"
        disabled={action.busy}
        onPress={() => {
          setMode(mode === 'signup' ? 'login' : 'signup');
          setPassword('');
          action.clear();
        }}
      />
      {mode !== 'reset' ? (
        <Button
          label="Esqueci minha senha"
          variant="quiet"
          disabled={action.busy}
          onPress={() => {
            setMode('reset');
            setPassword('');
            action.clear();
          }}
        />
      ) : (
        <Button
          label="Voltar para entrar"
          variant="quiet"
          disabled={action.busy}
          onPress={() => setMode('login')}
        />
      )}
      <Button
        label="Reenviar confirmação de e-mail"
        variant="quiet"
        disabled={action.busy}
        onPress={() => {
          void action.run(async () => {
            if (!supabase || !z.email().safeParse(email.trim()).success)
              throw new UserFacingError('Informe seu e-mail para reenviar a confirmação.');
            const { error } = await supabase.auth.resend({
              type: 'signup',
              email: email.trim(),
              options: { emailRedirectTo: Linking.createURL('auth/callback') },
            });
            authFailure(error);
          }, 'Se houver um cadastro aguardando confirmação, um novo e-mail será enviado.');
        }}
      />
      <Text muted variant="small">
        Seu espaço local anterior permanece separado da conta. Ele não é enviado automaticamente à
        nuvem.
      </Text>
      {__DEV__ && (
        <Text selectable muted variant="small">
          Callback para configurar no Supabase: {Linking.createURL('auth/callback')}
        </Text>
      )}
      <Button
        label="Continuar no espaço local"
        variant="quiet"
        disabled={action.busy}
        onPress={() => router.replace('/')}
      />
    </Screen>
  );
}
