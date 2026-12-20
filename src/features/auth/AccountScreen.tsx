import { useState } from 'react';
import { Alert } from 'react-native';
import { Redirect, useRouter } from 'expo-router';
import { supabase } from './client';
import { useAuth } from './AuthProvider';
import { authFailure } from './errors';
import { useWorkspace } from '@/features/workspace/WorkspaceProvider';
import { Button, Field, Header, Screen, Text } from '@/shared/components/ui';
import { Feedback, Section } from '@/shared/components/forms';
import { useAction } from '@/shared/hooks/useAction';
import { pickImage } from '@/core/storage/files';

export function AccountScreen() {
  const auth = useAuth();
  const workspace = useWorkspace();
  const router = useRouter();
  const [name, setName] = useState(
    workspace.preferences.name || String(auth.session?.user.user_metadata.display_name ?? ''),
  );
  const action = useAction();
  if (!auth.session) return <Redirect href="/entrar" />;
  return (
    <Screen topInset={false}>
      <Header title="Minha conta" subtitle={auth.session.user.email} />
      <Feedback {...action} />
      <Field
        label="Nome na conta"
        value={name}
        onChangeText={setName}
        maxLength={160}
        editable={!action.busy}
      />
      <Button
        label="Salvar nome"
        loading={action.busy}
        onPress={() => {
          void action.run(async () => {
            if (!supabase) return;
            const { error } = await supabase.auth.updateUser({
              data: { display_name: name.trim() },
            });
            authFailure(error);
            await workspace.setPreferences({ ...workspace.preferences, name: name.trim() });
          }, 'Nome salvo.');
        }}
      />
      <Button
        label="Escolher foto de perfil"
        icon="image"
        variant="secondary"
        loading={action.busy}
        onPress={() => {
          void action.run(async () => {
            const file = await pickImage(workspace.repository.ownerId);
            if (!file) return;
            await workspace.saveFile(file);
            await workspace.setPreferences({ ...workspace.preferences, avatarFileId: file.id });
          }, 'Foto de perfil salva.');
        }}
      />
      <Button
        label="Alterar senha"
        icon="lock"
        variant="secondary"
        onPress={() => router.push('/nova-senha')}
      />
      <Button
        label="Sincronização e arquivos privados"
        icon="refresh-cw"
        variant="secondary"
        onPress={() => router.push('/sincronizacao')}
      />
      <Section title="Privacidade">
        <Text muted>
          Os livros, textos e arquivos desta conta são privados. Sua cópia SQLite permanece
          disponível sem internet. Conteúdos do espaço local anterior ficam separados e podem ser
          acessados novamente após sair da conta.
        </Text>
        <Text muted variant="small">
          A sincronização usa o plano gratuito do Supabase. Áudios não são enviados a serviços de
          inteligência artificial.
        </Text>
      </Section>
      <Button
        label="Sair da conta"
        icon="log-out"
        variant="secondary"
        loading={action.busy}
        onPress={() =>
          Alert.alert(
            'Sair desta conta?',
            'As alterações serão guardadas neste dispositivo antes de sair. Dados ainda não sincronizados continuarão no espaço desta conta.',
            [
              { text: 'Cancelar', style: 'cancel' },
              {
                text: 'Sair',
                onPress: () => {
                  void action.run(async () => {
                    await auth.signOut();
                    router.replace('/');
                  });
                },
              },
            ],
          )
        }
      />
    </Screen>
  );
}
