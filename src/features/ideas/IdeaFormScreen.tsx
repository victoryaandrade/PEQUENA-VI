import { useRef, useState } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useWorkspace } from '@/features/workspace/WorkspaceProvider';
import { ideaSchema, type IdeaInput } from '@/features/workspace/schemas';
import { Button, EmptyState, Field, Header, Screen, Text } from '@/shared/components/ui';
import { useTheme } from '@/shared/theme/ThemeProvider';
import { useFormExit } from '@/shared/hooks/useFormExit';
import { countWords } from '@/shared/utils/text';

export function IdeaFormScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { ideas, saveIdea } = useWorkspace();
  const { largeText } = useTheme();
  const existing = ideas.find((idea) => idea.id === id);
  const [error, setError] = useState('');
  const saving = useRef(false);
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<IdeaInput>({
    resolver: zodResolver(ideaSchema),
    defaultValues: { title: existing?.title ?? '', body: existing?.body ?? '' },
  });
  const finish = useFormExit(isDirty, '/ideias');
  const body = useWatch({ control, name: 'body' });
  if (id !== 'nova' && !existing)
    return (
      <Screen>
        <EmptyState
          icon="file-text"
          title="Ideia não encontrada"
          description="Volte à central de ideias para escolher outro texto."
        />
      </Screen>
    );
  const submit = () =>
    handleSubmit(async (input) => {
      if (saving.current) return;
      saving.current = true;
      setError('');
      try {
        await saveIdea(input, existing);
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
        title={existing ? 'Uma ideia em construção' : 'O que veio à sua mente?'}
        subtitle="Você não precisa encontrar as palavras perfeitas."
      />
      <Controller
        control={control}
        name="title"
        render={({ field: { onChange, onBlur, value } }) => (
          <Field
            label="Título (opcional)"
            editable={!isSubmitting}
            placeholder="Um nome para esta ideia"
            value={value}
            onChangeText={onChange}
            onBlur={onBlur}
            maxLength={160}
            error={errors.title?.message}
          />
        )}
      />
      <Controller
        control={control}
        name="body"
        render={({ field: { onChange, onBlur, value } }) => (
          <Field
            label="Sua ideia"
            editable={!isSubmitting}
            placeholder="Comece por onde quiser…"
            value={value}
            onChangeText={onChange}
            onBlur={onBlur}
            multiline
            maxLength={100000}
            style={{
              minHeight: 280,
              fontFamily: 'Lora_400Regular',
              fontSize: largeText ? 21 : 19,
              lineHeight: largeText ? 34 : 31,
            }}
            error={errors.body?.message}
          />
        )}
      />
      <Text variant="small" muted>
        {countWords(body)} palavras · {body.length} caracteres
      </Text>
      {error && <Text accessibilityRole="alert">{error}</Text>}
      <Button
        label="Guardar ideia"
        icon="check"
        loading={isSubmitting}
        onPress={() => void submit()}
      />
      <Text variant="small" muted>
        Toque em Guardar ideia para salvar neste dispositivo.
      </Text>
    </Screen>
  );
}
