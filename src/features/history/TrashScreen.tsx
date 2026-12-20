import { useWorkspace } from '@/features/workspace/WorkspaceProvider';
import { Button, Header, Screen, Text } from '@/shared/components/ui';
import { Feedback, Section } from '@/shared/components/forms';
import { useAction } from '@/shared/hooks/useAction';
import { formatDate } from '@/shared/utils/text';

export function TrashScreen() {
  const { trash = [], restore } = useWorkspace();
  const action = useAction();
  return (
    <Screen topInset={false}>
      <Header title="Lixeira" subtitle="Seus conteúdos ficam aqui até você decidir restaurá-los." />
      <Feedback {...action} />
      {trash.length === 0 && <Text muted>A lixeira está vazia.</Text>}
      {trash.map((item) => (
        <Section key={`${item.entityType}:${item.id}`} title={item.title}>
          <Text muted variant="small">
            Removido em {formatDate(item.deletedAt)}
          </Text>
          <Button
            label={`Restaurar ${item.title}`}
            icon="rotate-ccw"
            loading={action.busy}
            onPress={() => {
              void action.run(() => restore(item.entityType, item.id), 'Conteúdo restaurado.');
            }}
          />
        </Section>
      ))}
    </Screen>
  );
}
