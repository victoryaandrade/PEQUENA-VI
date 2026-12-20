import { useEffect, useState } from 'react';
import { Alert } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { randomUUID } from 'expo-crypto';
import { z } from 'zod';
import { useWorkspace } from '@/features/workspace/WorkspaceProvider';
import { Button, EmptyState, Field, Header, Screen, Text } from '@/shared/components/ui';
import { Feedback, PickerField, Section } from '@/shared/components/forms';
import { useAction } from '@/shared/hooks/useAction';
import { usePersistentDraft } from '@/shared/hooks/usePersistentDraft';
import { useFormExit } from '@/shared/hooks/useFormExit';
import { entryKindLabels, type CreativeEntry, type EntryKind } from '@/shared/types/studio';
import { UserFacingError } from '@/core/errors';

const entrySchema = z.object({
  title: z.string().max(160),
  body: z.string().max(100000),
  date: z.string().max(160),
  source: z.string().max(2000),
  chapterId: z.string(),
  completed: z.boolean(),
});

export function PlanningScreen() {
  const { bookId, entryId, entryKind } = useLocalSearchParams<{
    bookId: string;
    entryId?: string;
    entryKind?: string;
  }>();
  const workspace = useWorkspace();
  const [kind, setKind] = useState<EntryKind>(
    entryKind && entryKind in entryKindLabels ? (entryKind as EntryKind) : 'structure',
  );
  const [selected, setSelected] = useState<CreativeEntry | undefined>(() =>
    workspace.entries.find((item) => item.id === entryId && item.bookId === bookId),
  );
  const [creating, setCreating] = useState<string | undefined>(() =>
    entryId && !workspace.entries.some((item) => item.id === entryId) ? entryId : undefined,
  );
  const book = workspace.books.find((item) => item.id === bookId);
  const action = useAction();
  if (!book)
    return (
      <Screen>
        <EmptyState
          icon="book"
          title="Livro não encontrado"
          description="Escolha um livro na biblioteca."
        />
      </Screen>
    );
  if (selected || creating)
    return (
      <EntryEditor
        key={selected?.id ?? creating}
        id={selected?.id ?? creating!}
        entry={selected}
        bookId={bookId}
        kind={kind}
        onClose={() => {
          setSelected(undefined);
          setCreating(undefined);
        }}
      />
    );
  const entries = (workspace.entries ?? []).filter(
    (item) => item.bookId === bookId && item.kind === kind,
  );
  return (
    <Screen topInset={false}>
      <Header title="Planejamento" subtitle={book.title} />
      <PickerField
        label="Ferramenta"
        value={kind}
        options={Object.entries(entryKindLabels).map(([value, label]) => ({ value, label }))}
        onChange={(value) => setKind(value as EntryKind)}
      />
      <Feedback {...action} />
      <Button
        label={`Adicionar: ${entryKindLabels[kind]}`}
        icon="plus"
        onPress={() => setCreating(randomUUID())}
      />
      {entries.length === 0 && <Text muted>Organize aqui as peças da sua história.</Text>}
      {entries.map((item) => (
        <Section key={item.id} title={`${item.completed ? '✓ ' : ''}${item.title}`}>
          {item.fields.date ? (
            <Text muted variant="small">
              {item.fields.date}
            </Text>
          ) : null}
          <Text variant="reading" numberOfLines={5}>
            {item.fields.body}
          </Text>
          <Button
            label={`Editar ${item.title}`}
            variant="secondary"
            onPress={() => setSelected(item)}
          />
          {kind === 'task' && (
            <Button
              label={item.completed ? 'Reabrir tarefa' : 'Concluir tarefa'}
              variant="secondary"
              loading={action.busy}
              onPress={() => {
                void action.run(() =>
                  workspace.saveEntry({
                    ...item,
                    completed: !item.completed,
                    updatedAt: new Date().toISOString(),
                  }),
                );
              }}
            />
          )}
          <Button
            label={`Remover ${item.title}`}
            variant="quiet"
            disabled={action.busy}
            onPress={() =>
              Alert.alert('Mover para a lixeira?', 'Você poderá restaurar este registro.', [
                { text: 'Cancelar', style: 'cancel' },
                {
                  text: 'Mover para lixeira',
                  style: 'destructive',
                  onPress: () => {
                    void action.run(() => workspace.remove('entries', item.id));
                  },
                },
              ])
            }
          />
        </Section>
      ))}
    </Screen>
  );
}

function EntryEditor({
  id,
  bookId,
  kind,
  entry,
  onClose,
}: {
  id: string;
  bookId: string;
  kind: EntryKind;
  entry?: CreativeEntry;
  onClose: () => void;
}) {
  const workspace = useWorkspace();
  const action = useAction();
  const draft = usePersistentDraft(
    `entry:${id}`,
    `/planejamento/${bookId}?entryId=${id}&entryKind=${kind}`,
    {
      title: entry?.title ?? '',
      body: entry?.fields.body ?? '',
      date: entry?.fields.date ?? '',
      source: entry?.fields.source ?? '',
      chapterId: entry?.chapterId ?? '',
      completed: entry?.completed ?? false,
    },
    (value) => entrySchema.parse(value),
  );
  const [data, setData] = useState(draft.initial);
  const [dirty, setDirty] = useState(false);
  useFormExit(dirty, '/biblioteca', { onDiscard: draft.clear });
  const writer = draft.writer;
  useEffect(() => {
    if (dirty) void writer.submit(data).catch(() => undefined);
  }, [dirty, data, writer]);
  function patch(update: Partial<typeof data>) {
    setData((current) => ({ ...current, ...update }));
    setDirty(true);
  }
  return (
    <Screen topInset={false}>
      <Header
        title={entryKindLabels[kind]}
        subtitle="Guarde os detalhes que sustentam sua história."
      />
      <Feedback {...action} />
      <Field
        label="Título"
        value={data.title}
        onChangeText={(title) => patch({ title })}
        maxLength={160}
      />
      <Field
        label={
          kind === 'character'
            ? 'Características, história e motivações'
            : kind === 'research'
              ? 'Pesquisa e anotações'
              : 'Conteúdo'
        }
        value={data.body}
        onChangeText={(body) => patch({ body })}
        multiline
        maxLength={100000}
        style={{ minHeight: 220 }}
      />
      <Field
        label="Data ou posição na história (opcional)"
        value={data.date}
        onChangeText={(date) => patch({ date })}
        maxLength={160}
      />
      <Field
        label="Fonte ou referência (opcional)"
        value={data.source}
        onChangeText={(source) => patch({ source })}
        maxLength={2000}
      />
      <PickerField
        label="Capítulo relacionado"
        value={data.chapterId}
        options={[
          { value: '', label: 'Livro inteiro' },
          ...workspace.chapters
            .filter((chapter) => chapter.bookId === bookId)
            .map((chapter) => ({ value: chapter.id, label: chapter.title })),
        ]}
        onChange={(chapterId) => patch({ chapterId })}
      />
      {draft.state.failed && (
        <Text accessibilityRole="alert">Falha ao guardar o rascunho. Tente salvar novamente.</Text>
      )}
      <Button
        label="Salvar planejamento"
        loading={action.busy}
        onPress={() => {
          void action.run(async () => {
            if (!data.title.trim()) throw new UserFacingError('Dê um título a este registro.');
            await writer.flush();
            const now = new Date().toISOString();
            await workspace.saveEntry({
              id,
              bookId,
              kind,
              title: data.title.trim(),
              fields: { body: data.body, date: data.date, source: data.source },
              chapterId: data.chapterId || null,
              completed: data.completed,
              position:
                entry?.position ??
                workspace.entries.filter((item) => item.bookId === bookId).length,
              createdAt: entry?.createdAt ?? now,
              updatedAt: now,
            });
            await draft.clear();
            setDirty(false);
            onClose();
          });
        }}
      />
      <Button
        label="Voltar ao planejamento"
        variant="quiet"
        disabled={action.busy}
        onPress={() => {
          if (!dirty) {
            onClose();
            return;
          }
          Alert.alert(
            'Descartar alterações?',
            'As alterações deste registro ainda não foram confirmadas.',
            [
              { text: 'Continuar editando', style: 'cancel' },
              {
                text: 'Descartar',
                style: 'destructive',
                onPress: () => {
                  void action.run(async () => {
                    await draft.clear();
                    onClose();
                  });
                },
              },
            ],
          );
        }}
      />
    </Screen>
  );
}
