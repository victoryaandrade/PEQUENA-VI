import { useState } from 'react';
import { Redirect, useRouter } from 'expo-router';
import { useAuth } from './AuthProvider';
import { supabase } from './client';
import { authFailure } from './errors';
import { Button, Field, Header, Screen } from '@/shared/components/ui';
import { Feedback } from '@/shared/components/forms';
import { useAction } from '@/shared/hooks/useAction';
import { UserFacingError } from '@/core/errors';

export function PasswordScreen() {
  const auth = useAuth();
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const action = useAction();
  if (!auth.session) return <Redirect href="/entrar" />;
  return (
    <Screen topInset={false}>
      <Header title="Sua nova senha" />
      <Feedback {...action} />
      <Field
        label="Nova senha"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="new-password"
        maxLength={128}
        editable={!action.busy}
      />
      <Field
        label="Confirmar nova senha"
        value={confirmation}
        onChangeText={setConfirmation}
        secureTextEntry
        autoComplete="new-password"
        maxLength={128}
        editable={!action.busy}
      />
      <Button
        label="Salvar nova senha"
        loading={action.busy}
        onPress={() => {
          void action.run(async () => {
            if (!supabase || password.length < 8)
              throw new UserFacingError('Use uma senha com pelo menos 8 caracteres.');
            if (password !== confirmation)
              throw new UserFacingError('As duas senhas precisam ser iguais.');
            const { error } = await supabase.auth.updateUser({ password });
            authFailure(error);
            setPassword('');
            setConfirmation('');
            auth.completeRecovery();
            router.replace('/conta');
          }, 'Senha alterada.');
        }}
      />
    </Screen>
  );
}
