import { useEffect, useState } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { z } from 'zod';
import { useWorkspace } from '@/features/workspace/WorkspaceProvider';
import { normalizeBook } from '@/features/workspace/normalize';
import { pickImage } from '@/core/storage/files';
import { UserFacingError } from '@/core/errors';
import { Button, EmptyState, Field, Header, Screen, Text } from '@/shared/components/ui';
import { Feedback, PickerField, Section } from '@/shared/components/forms';
import { useAction } from '@/shared/hooks/useAction';
import { usePersistentDraft } from '@/shared/hooks/usePersistentDraft';
import { useFormExit } from '@/shared/hooks/useFormExit';
import { bookStatusLabels, type BookSettings, type BookStatus } from '@/shared/types/studio';
import { BookCover } from './BookCover';

const color = z.string().regex(/^#[0-9a-f]{6}$/i, 'Use uma cor no formato #493630.');
export const bookSettingsSchema = z.object({
  author: z.string().max(160),
  subtitle: z.string().max(250),
  genre: z.string().max(160),
  description: z.string().max(10000),
  audience: z.string().max(250),
  dedication: z.string().max(10000),
  acknowledgments: z.string().max(10000),
  coverFileId: z.string().nullable(),
  font: z.enum(['lora', 'sans']),
  fontSize: z.number().min(8).max(32),
  lineHeight: z.number().min(1).max(3),
  margin: z.number().min(16).max(100),
  textColor: color,
  backgroundColor: color,
  pageNumbers: z.boolean(),
  coverTitle: z.string().max(160),
  coverTextColor: z.union([color, z.literal('')]),
  coverBackgroundColor: z.union([color, z.literal('')]),
});
const metadataSchema = z.object({
  settings: bookSettingsSchema,
  status: z.enum(['idea', 'planning', 'writing', 'review', 'finished', 'archived']),
  targetWords: z.number().int().nonnegative().max(10000000),
  deadline: z
    .string()
    .refine(
      (value) =>
        !value ||
        (/^\d{4}-\d{2}-\d{2}$/.test(value) &&
          Number.isFinite(Date.parse(value)) &&
          new Date(value).toISOString().slice(0, 10) === value),
      'Use uma data válida no formato AAAA-MM-DD.',
    ),
});

export function CustomizeScreen() {
  const { bookId } = useLocalSearchParams<{ bookId: string }>();
  const workspace = useWorkspace();
  const existing = workspace.books.find((item) => item.id === bookId);
  const book = existing ? normalizeBook(existing) : null;
  const draft = usePersistentDraft(
    `book-settings:${bookId}`,
    `/personalizar/${bookId}`,
    {
      settings: book?.settings ?? ({} as BookSettings),
      status: book?.status ?? 'idea',
      targetWords: book?.targetWords ?? 0,
      deadline: book?.deadline ?? '',
    },
    (value) => metadataSchema.parse(value),
  );
  const [data, setData] = useState(draft.initial);
  const [dirty, setDirty] = useState(false);
  const action = useAction();
  const finish = useFormExit(dirty, '/biblioteca', { onDiscard: draft.clear });
  const writer = draft.writer;
  useEffect(() => {
    if (dirty) void writer.submit(data).catch(() => undefined);
  }, [data, dirty, writer]);
  if (!book)
    return (
      <Screen>
        <EmptyState
          icon="book"
          title="Livro não encontrado"
          description="Volte à biblioteca para escolher outro livro."
        />
      </Screen>
    );
  function patch(update: Partial<typeof data>) {
    setData((current) => ({ ...current, ...update }));
    setDirty(true);
  }
  function settings(update: Partial<BookSettings>) {
    patch({ settings: { ...data.settings, ...update } });
  }
  const fields: {
    key: keyof Pick<
      BookSettings,
      | 'author'
      | 'subtitle'
      | 'genre'
      | 'audience'
      | 'description'
      | 'dedication'
      | 'acknowledgments'
      | 'coverTitle'
      | 'textColor'
      | 'backgroundColor'
      | 'coverTextColor'
      | 'coverBackgroundColor'
    >;
    label: string;
    multiline?: boolean;
  }[] = [
    { key: 'author', label: 'Nome do autor' },
    { key: 'subtitle', label: 'Subtítulo' },
    { key: 'genre', label: 'Gênero' },
    { key: 'audience', label: 'Público' },
    { key: 'description', label: 'Descrição', multiline: true },
    { key: 'dedication', label: 'Dedicatória', multiline: true },
    { key: 'acknowledgments', label: 'Agradecimentos', multiline: true },
    { key: 'coverTitle', label: 'Título na capa (opcional)' },
    { key: 'textColor', label: 'Cor do texto (#RRGGBB)' },
    { key: 'backgroundColor', label: 'Cor das páginas (#RRGGBB)' },
    { key: 'coverTextColor', label: 'Cor do texto da capa (opcional)' },
    { key: 'coverBackgroundColor', label: 'Cor da capa (opcional)' },
  ];
  return (
    <Screen topInset={false}>
      <Header title="Seu livro, seu jeito" subtitle={book.title} />
      <BookCover compact book={{ ...book, settings: data.settings }} />
      <Feedback {...action} />
      <Button
        label="Escolher imagem de capa"
        variant="secondary"
        loading={action.busy}
        onPress={() => {
          void action.run(async () => {
            const file = await pickImage(workspace.repository.ownerId);
            if (file) {
              await workspace.saveFile(file);
              settings({ coverFileId: file.id });
            }
          }, 'Imagem adicionada ao rascunho.');
        }}
      />
      {data.settings.coverFileId && (
        <Button
          label="Remover imagem da capa"
          variant="quiet"
          onPress={() => settings({ coverFileId: null })}
        />
      )}
      <PickerField
        label="Status do livro"
        value={data.status}
        options={Object.entries(bookStatusLabels).map(([value, label]) => ({ value, label }))}
        onChange={(value) => patch({ status: value as BookStatus })}
      />
      <Field
        label="Meta de palavras"
        value={String(data.targetWords)}
        keyboardType="number-pad"
        onChangeText={(value) => {
          if (/^\d{0,8}$/.test(value)) patch({ targetWords: Number(value) });
        }}
      />
      <Field
        label="Prazo (AAAA-MM-DD, opcional)"
        value={data.deadline}
        maxLength={10}
        onChangeText={(deadline) => patch({ deadline })}
      />
      {fields.map(({ key, label, multiline }) => (
        <Field
          key={key}
          label={label}
          value={data.settings[key]}
          multiline={multiline}
          maxLength={multiline ? 10000 : key === 'subtitle' || key === 'audience' ? 250 : 160}
          onChangeText={(value) => settings({ [key]: value })}
        />
      ))}
      <Section title="Páginas e tipografia">
        <PickerField
          label="Fonte do livro"
          value={data.settings.font}
          options={[
            { value: 'lora', label: 'Lora' },
            { value: 'sans', label: 'DM Sans' },
          ]}
          onChange={(font) => settings({ font: font as BookSettings['font'] })}
        />
        <PickerField
          label="Tamanho da fonte"
          value={String(data.settings.fontSize)}
          options={[10, 11, 12, 14, 16, 18, 20, 24].map((size) => ({
            value: String(size),
            label: `${size} pt`,
          }))}
          onChange={(value) => settings({ fontSize: Number(value) })}
        />
        <PickerField
          label="Espaçamento entre linhas"
          value={String(data.settings.lineHeight)}
          options={[1, 1.3, 1.5, 1.6, 1.8, 2].map((size) => ({
            value: String(size),
            label: String(size),
          }))}
          onChange={(value) => settings({ lineHeight: Number(value) })}
        />
        <PickerField
          label="Margens"
          value={String(data.settings.margin)}
          options={[24, 36, 48, 60, 72].map((size) => ({
            value: String(size),
            label: `${size} pt`,
          }))}
          onChange={(value) => settings({ margin: Number(value) })}
        />
        <PickerField
          label="Numeração de páginas"
          value={String(data.settings.pageNumbers)}
          options={[
            { value: 'true', label: 'Mostrar' },
            { value: 'false', label: 'Ocultar' },
          ]}
          onChange={(value) => settings({ pageNumbers: value === 'true' })}
        />
      </Section>
      {draft.state.failed && (
        <Text accessibilityRole="alert">
          O rascunho ainda não foi guardado. Tente salvar novamente.
        </Text>
      )}
      <Button
        label="Salvar personalização"
        loading={action.busy}
        onPress={() => {
          void action.run(async () => {
            const result = metadataSchema.safeParse(data);
            if (!result.success)
              throw new UserFacingError(
                result.error.issues.map((issue) => issue.message).join(' '),
              );
            await writer.flush();
            await workspace.patchBook(book, result.data);
            await draft.clear();
            finish();
          });
        }}
      />
    </Screen>
  );
}
