import { Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '@/features/auth/AuthProvider';
import { supabase } from '@/features/auth/client';
import { useWorkspace } from '@/features/workspace/WorkspaceProvider';
import { Button, Header, Screen, Text } from '@/shared/components/ui';
import { Feedback, Section } from '@/shared/components/forms';
import { useAction } from '@/shared/hooks/useAction';
import { useSync } from './SyncProvider';
import { downloadPrivateFile } from './transport';

function preview(payload: string): string {
  try {
    const data: Record<string, unknown> = JSON.parse(payload);
    return String(
      data.text ??
        data.body ??
        data.synopsis ??
        data.name ??
        data.title ??
        'Preferências e metadados',
    );
  } catch {
    return 'Prévia indisponível. O registro completo foi preservado.';
  }
}
export function SyncScreen() {
  const auth = useAuth();
  const router = useRouter();
  const workspace = useWorkspace();
  const sync = useSync();
  const action = useAction();
  if (!auth.session)
    return (
      <Screen>
        <Header title="Sincronização" subtitle="Seu espaço local permanece neste dispositivo." />
        <Button label="Entrar na minha conta" onPress={() => router.push('/entrar')} />
      </Screen>
    );
  return (
    <Screen topInset={false}>
      <Header
        title="Sincronização"
        subtitle="Suas alterações ficam no SQLite e são enviadas quando há conexão."
      />
      <Feedback {...sync} />
      <Feedback {...action} />
      <Text muted>
        {workspace.pendingSync} operações pendentes · {workspace.conflicts.length} conflitos
      </Text>
      <Button
        label="Sincronizar agora"
        icon="refresh-cw"
        loading={sync.busy}
        onPress={() => {
          void sync.synchronize();
        }}
      />
      {workspace.conflicts.map((conflict) => (
        <Section key={conflict.id} title="Revisar versões diferentes">
          <Text variant="small" muted>
            {conflict.entityType} · {new Date(conflict.createdAt).toLocaleString('pt-BR')}
          </Text>
          <Text variant="heading">Neste dispositivo</Text>
          <Text variant="reading" numberOfLines={15}>
            {preview(conflict.localPayload)}
          </Text>
          <Text variant="heading">Na sua conta</Text>
          <Text variant="reading" numberOfLines={15}>
            {preview(conflict.remotePayload)}
          </Text>
          {(['local', 'remote'] as const).map((choice) => (
            <Button
              key={choice}
              label={choice === 'local' ? 'Usar versão deste dispositivo' : 'Usar versão da conta'}
              variant="secondary"
              disabled={action.busy || sync.busy}
              onPress={() =>
                Alert.alert(
                  'Confirmar a versão?',
                  'As duas versões continuarão preservadas no histórico. A versão escolhida será usada para continuar o trabalho.',
                  [
                    { text: 'Cancelar', style: 'cancel' },
                    {
                      text: 'Confirmar',
                      onPress: () => {
                        void action.run(
                          () => workspace.resolveConflict(conflict, choice),
                          'Conflito resolvido. As duas versões foram preservadas.',
                        );
                      },
                    },
                  ],
                )
              }
            />
          ))}
          <Button
            label="Ver histórico preservado"
            variant="quiet"
            onPress={() =>
              router.push({
                pathname: '/historico/[kind]/[id]',
                params: { kind: conflict.entityType, id: conflict.entityId },
              })
            }
          />
        </Section>
      ))}
      {workspace.files
        .filter((file) => file.remotePath && !file.localUri)
        .map((file) => (
          <Section key={file.id} title={file.name}>
            <Text muted variant="small">
              Disponível na nuvem · {(file.size / 1048576).toFixed(1)} MB
            </Text>
            <Button
              label={`Baixar ${file.name}`}
              icon="download"
              loading={action.busy}
              onPress={() => {
                void action.run(async () => {
                  if (!supabase) return;
                  await downloadPrivateFile(supabase, workspace.repository, file);
                  await workspace.refresh();
                }, 'Arquivo disponível sem internet neste dispositivo.');
              }}
            />
          </Section>
        ))}
      <Text muted variant="small">
        Somente dados desta conta são enviados. Imagens e áudios ficam em buckets privados. O plano
        gratuito pode ter limites; nenhuma contratação ou atualização de plano é feita pelo
        aplicativo.
      </Text>
    </Screen>
  );
}
