import { useEffect } from 'react';
import { Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { useWorkspace } from '@/features/workspace/WorkspaceProvider';
import { Button, Header, Screen, Text } from '@/shared/components/ui';
import { Feedback, Section } from '@/shared/components/forms';
import { useAction } from '@/shared/hooks/useAction';

export function DraftsScreen() {
  const { drafts, refresh, clearDraft } = useWorkspace();
  const router = useRouter();
  const action = useAction();
  useEffect(() => {
    void refresh().catch(() => undefined);
  }, [refresh]);
  return (
    <Screen topInset={false}>
      <Header
        title="Rascunhos recuperados"
        subtitle="Textos ainda não confirmados, guardados neste dispositivo."
      />
      <Feedback {...action} />
      {drafts.length === 0 && <Text muted>Nenhum rascunho pendente.</Text>}
      {drafts.map((draft) => {
        const title =
          typeof draft.data.title === 'string' && draft.data.title.trim()
            ? draft.data.title
            : 'Rascunho sem título';
        const supported =
          /^\/(?:novo-livro|livro\/[^/?]+|ideia\/[^/?]+|capitulo\/[^/?]+|personalizar\/[^/?]+|planejamento\/[^/?]+)(?:\?[^#]*)?$/.test(
            draft.route,
          );
        return (
          <Section key={draft.id} title={title}>
            <Text muted variant="small">
              {new Date(draft.updatedAt).toLocaleString('pt-BR')}
            </Text>
            {supported ? (
              <Button
                label={`Continuar ${title}`}
                icon="edit-3"
                onPress={() => router.push(draft.route as Parameters<typeof router.push>[0])}
              />
            ) : (
              <Text muted>
                Este rascunho pertence a uma tela ainda indisponível. O conteúdo foi preservado.
              </Text>
            )}
            <Button
              label={`Descartar ${title}`}
              variant="quiet"
              disabled={action.busy}
              onPress={() =>
                Alert.alert(
                  'Descartar rascunho?',
                  'Esta ação remove somente o rascunho. O conteúdo já confirmado permanece salvo.',
                  [
                    { text: 'Cancelar', style: 'cancel' },
                    {
                      text: 'Descartar',
                      style: 'destructive',
                      onPress: () => {
                        void action.run(() => clearDraft(draft.id), 'Rascunho descartado.');
                      },
                    },
                  ],
                )
              }
            />
          </Section>
        );
      })}
    </Screen>
  );
}
