import { useRef, useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useWorkspace } from '@/features/workspace/WorkspaceProvider';
import { bookSchema, type BookInput } from '@/features/workspace/schemas';
import { BookCover } from './BookCover';
import { Button, EmptyState, Field, Header, Screen, Text } from '@/shared/components/ui';
import { useFormExit } from '@/shared/hooks/useFormExit';
import type { BookColor } from '@/shared/types/workspace';

export function BookFormScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { books, saveBook } = useWorkspace();
  const existing = books.find((book) => book.id === id);
  const [error, setError] = useState('');
  const saving = useRef(false);
  const {
    control,
    handleSubmit,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<BookInput>({
    resolver: zodResolver(bookSchema),
    defaultValues: {
      title: existing?.title ?? '',
      synopsis: existing?.synopsis ?? '',
      color: existing?.color ?? 'clay',
    },
  });
  const finish = useFormExit(isDirty, '/biblioteca');
  const title = useWatch({ control, name: 'title' });
  const color = useWatch({ control, name: 'color' });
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
        await saveBook(input, existing);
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
      <Button
        label="Salvar livro"
        icon="check"
        loading={isSubmitting}
        onPress={() => void submit()}
      />
      <Text variant="small" muted>
        Salvo neste dispositivo. Capítulos, planejamento e sincronização serão adicionados nas
        próximas etapas.
      </Text>
    </Screen>
  );
}
