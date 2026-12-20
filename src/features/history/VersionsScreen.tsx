import { useEffect, useState } from 'react';
import { Alert } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useWorkspace } from '@/features/workspace/WorkspaceProvider';
import { Button, Header, Screen, Text } from '@/shared/components/ui';
import { Feedback, Section } from '@/shared/components/forms';
import { useAction } from '@/shared/hooks/useAction';
import type { DocumentVersion } from '@/shared/types/studio';
import { isEntityKind } from '@/features/workspace/studioRepository';

export function VersionsScreen() {
  const { kind, id } = useLocalSearchParams<{ kind: string; id: string }>();
  const { repository, restoreVersion } = useWorkspace();
  const [versions, setVersions] = useState<DocumentVersion[]>([]);
  const [error, setError] = useState('');
  const action = useAction();
  async function load() {
    await Promise.resolve();
    if (!isEntityKind(kind)) {
      setError('Tipo de conteúdo inválido.');
      return;
    }
    try {
      setVersions(await repository.versions(kind, id));
      setError('');
    } catch {
      setError('Não foi possível abrir o histórico. Tente novamente.');
    }
  }
  useEffect(() => {
    if (!isEntityKind(kind)) return;
    let active = true;
    void repository.versions(kind, id).then(
      (items) => {
        if (active) setVersions(items);
      },
      () => {
        if (active) setError('Não foi possível abrir o histórico. Tente novamente.');
      },
    );
    return () => {
      active = false;
    };
  }, [repository, kind, id]);
  return (
    <Screen topInset={false}>
      <Header
        title="Histórico de versões"
        subtitle="Ao restaurar, a versão atual também é preservada no histórico."
      />
      <Feedback {...action} />
      {error ? (
        <>
          <Text accessibilityRole="alert">{error}</Text>
          <Button
            label="Tentar novamente"
            onPress={() => {
              void load();
            }}
          />
        </>
      ) : (
        versions.length === 0 && (
          <Text muted>As versões anteriores aparecerão aqui após as próximas alterações.</Text>
        )
      )}
      {versions.map((version) => {
        let preview = '';
        try {
          const data: Record<string, unknown> = JSON.parse(version.payload);
          preview = String(data.text ?? data.body ?? data.synopsis ?? '');
        } catch {
          preview = 'Conteúdo indisponível para prévia.';
        }
        return (
          <Section key={version.id} title={new Date(version.createdAt).toLocaleString('pt-BR')}>
            <Text variant="reading" numberOfLines={12}>
              {preview || 'Versão sem texto.'}
            </Text>
            <Button
              label="Restaurar esta versão"
              variant="secondary"
              loading={action.busy}
              onPress={() =>
                Alert.alert(
                  'Restaurar esta versão?',
                  'O conteúdo atual será guardado antes da restauração.',
                  [
                    { text: 'Cancelar', style: 'cancel' },
                    {
                      text: 'Restaurar',
                      onPress: () => {
                        void action.run(async () => {
                          await restoreVersion(version);
                          await load();
                        }, 'Versão restaurada.');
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
