import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useWorkspace } from '@/features/workspace/WorkspaceProvider';
import { bookDraftSchema, bookSchema, type BookInput } from '@/features/workspace/schemas';
import { BookCover } from './BookCover';
import { Button, EmptyState, Field, Header, Screen, Text } from '@/shared/components/ui';
import { useFormExit } from '@/shared/hooks/useFormExit';
import type { BookColor } from '@/shared/types/workspace';
import { usePersistentDraft } from '@/shared/hooks/usePersistentDraft';

export function BookFormScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const router = useRouter();
  const { books, saveBook } = useWorkspace();
  const existing = books.find((book) => book.id === id);
  const [error, setError] = useState('');
  const saving = useRef(false);
  const draftId = id ? `book:${id}` : 'book:new';
  const draft = usePersistentDraft(
    draftId,
    id ? `/livro/${id}` : '/novo-livro',
    {
      title: existing?.title ?? '',
      synopsis: existing?.synopsis ?? '',
      color: existing?.color ?? 'clay',
    },
    (value) => bookDraftSchema.parse(value),
  );
  const {
    control,
    handleSubmit,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<BookInput>({
    resolver: zodResolver(bookSchema),
    defaultValues: draft.initial,
  });
  const finish = useFormExit(isDirty, '/biblioteca', { onDiscard: draft.clear });
  const title = useWatch({ control, name: 'title' });
  const color = useWatch({ control, name: 'color' });
  const synopsis = useWatch({ control, name: 'synopsis' });
  const writer = draft.writer;
  useEffect(() => {
    if (isDirty) void writer.submit({ title, synopsis, color }).catch(() => undefined);
  }, [writer, isDirty, title, synopsis, color]);
  if (id && !existing)
    return (
      <Screen>
        <EmptyState
          icon="book"
          title="Livro não encontrado"
          description="Volte à biblioteca para escolher outro livro."
        />
      </Screen>
    );
  const submit = () =>
    handleSubmit(async (input) => {
      if (saving.current) return;
      saving.current = true;
      setError('');
      try {
        await writer.flush();
        await saveBook(input, existing, draftId);
        finish();
      } catch {
        saving.current = false;
        setError(
          'Não foi possível salvar. Seu texto continua aqui. Verifique o espaço do dispositivo e tente novamente.',
        );
      }
    })();
  return (
    <Screen topInset={false}>
      <Header
        title={existing ? 'Seu livro' : 'Um novo começo'}
        subtitle="Só o título é necessário. O resto pode esperar."
      />
      <View style={{ width: 172, alignSelf: 'center', marginVertical: 4 }}>
        <BookCover compact book={{ title: title.trim() || 'Sua próxima história', color }} />
      </View>
      <Controller
        control={control}
        name="title"
        render={({ field: { onChange, onBlur, value } }) => (
          <Field
            label="Título do livro"
            editable={!isSubmitting}
            placeholder="Como sua história se chama?"
            value={value}
            onChangeText={onChange}
            onBlur={onBlur}
            error={errors.title?.message}
            maxLength={160}
            autoCapitalize="sentences"
          />
        )}
      />
      <Controller
        control={control}
        name="synopsis"
        render={({ field: { onChange, onBlur, value } }) => (
          <Field
            label="Sinopse (opcional)"
            editable={!isSubmitting}
            placeholder="Uma pequena semente da sua história…"
            value={value}
            onChangeText={onChange}
            onBlur={onBlur}
            error={errors.synopsis?.message}
            multiline
            style={{ minHeight: 150 }}
            maxLength={10000}
          />
        )}
      />
      <View style={{ gap: 12 }}>
        <Text>Cor da capa</Text>
        <Controller
          control={control}
          name="color"
          render={({ field: { onChange, value } }) => (
            <View style={{ gap: 8, flexDirection: 'row', flexWrap: 'wrap' }}>
              {(['clay', 'forest', 'sand'] as BookColor[]).map((color) => (
                <Button
                  key={color}
                  label={{ clay: 'Argila', forest: 'Floresta', sand: 'Areia' }[color]}
                  disabled={isSubmitting}
                  variant={value === color ? 'primary' : 'secondary'}
                  onPress={() => onChange(color)}
                />
              ))}
            </View>
          )}
        />
      </View>
      {error && <Text accessibilityRole="alert">{error}</Text>}
      {draft.state.failed ? (
        <>
          <Text accessibilityRole="alert">
            Não foi possível guardar o rascunho. Seu texto continua aqui.
          </Text>
          <Button
            label="Tentar salvar rascunho"
            variant="secondary"
            onPress={() => {
              void writer.flush().catch(() => undefined);
            }}
          />
        </>
      ) : (
        <Text variant="small" muted>
          {draft.state.pending
            ? 'Guardando rascunho…'
            : draft.state.savedAt || draft.recovered
              ? 'Rascunho guardado neste dispositivo.'
              : 'Seu rascunho será guardado enquanto você escreve.'}
        </Text>
      )}
      <Button
        label="Salvar livro"
        icon="check"
        loading={isSubmitting}
        onPress={() => void submit()}
      />
      {existing && (
        <>
          <Button
            label="Abrir capítulos"
            icon="book-open"
            variant="secondary"
            onPress={() =>
              router.push({ pathname: '/capitulos/[bookId]', params: { bookId: existing.id } })
            }
          />
          <Button
            label="Personalizar livro"
            icon="sliders"
            variant="secondary"
            onPress={() =>
              router.push({ pathname: '/personalizar/[bookId]', params: { bookId: existing.id } })
            }
          />
        </>
      )}
      <Text variant="small" muted>
        Salvo neste dispositivo. Quando você usa uma conta, as alterações entram na fila de
        sincronização.
      </Text>
    </Screen>
  );
}
