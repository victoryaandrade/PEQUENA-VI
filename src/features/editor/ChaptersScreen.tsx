import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useWorkspace } from '@/features/workspace/WorkspaceProvider';
import {
  Button,
  EmptyState,
  Field,
  Header,
  IconButton,
  Screen,
  Text,
} from '@/shared/components/ui';
import { Feedback, PickerField, Section } from '@/shared/components/forms';
import { useAction } from '@/shared/hooks/useAction';
import { chapterStatusLabels } from '@/shared/types/studio';
import { countWords } from '@/shared/utils/text';

export function ChaptersScreen() {
  const { bookId } = useLocalSearchParams<{ bookId: string }>();
  const router = useRouter();
  const workspace = useWorkspace();
  const book = workspace.books.find((item) => item.id === bookId);
  const chapters = (workspace.chapters ?? []).filter((item) => item.bookId === bookId);
  const action = useAction();
  const refresh = workspace.refresh;
  useFocusEffect(
    useCallback(() => {
      void refresh().catch(() => undefined);
    }, [refresh]),
  );
  const [title, setTitle] = useState('');
  const opened = useRef(false);
  useEffect(() => {
    if (book && !opened.current) {
      opened.current = true;
      void workspace.markBookOpened(book.id).catch(() => {
        opened.current = false;
      });
    }
  }, [book, workspace]);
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
  function reorder(index: number, direction: number) {
    const ids = chapters.map((item) => item.id);
    const other = index + direction;
    if (other < 0 || other >= ids.length) return;
    [ids[index], ids[other]] = [ids[other]!, ids[index]!];
    void action.run(() => workspace.reorderChapters(bookId, ids), 'Ordem dos capítulos salva.');
  }
  return (
    <Screen topInset={false}>
      <Header
        title={book.title}
        subtitle={`${chapters.length} capítulos · ${chapters.reduce((sum, item) => sum + countWords(item.text), 0)} palavras`}
      />
      <Feedback {...action} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <Button
          label="Editar livro"
          variant="secondary"
          onPress={() => router.push({ pathname: '/livro/[id]', params: { id: bookId } })}
        />
        <Button
          label="Planejamento"
          variant="secondary"
          onPress={() => router.push({ pathname: '/planejamento/[bookId]', params: { bookId } })}
        />
        <Button
          label="Prévia e exportação"
          variant="secondary"
          onPress={() => router.push({ pathname: '/previa/[bookId]', params: { bookId } })}
        />
      </View>
      <Section title="Novo capítulo">
        <Field
          label="Título do capítulo"
          value={title}
          onChangeText={setTitle}
          maxLength={160}
          editable={!action.busy}
        />
        <Button
          label="Criar capítulo"
          icon="plus"
          disabled={!title.trim()}
          loading={action.busy}
          onPress={() => {
            void action.run(async () => {
              const id = await workspace.createChapter(bookId, title);
              setTitle('');
              router.push({ pathname: '/capitulo/[id]', params: { id } });
            });
          }}
        />
      </Section>
      {chapters.length === 0 && (
        <Text muted>Seus capítulos aparecerão aqui na ordem do livro.</Text>
      )}
      {chapters.map((chapter, index) => (
        <Section key={chapter.id} title={`${index + 1}. ${chapter.title}`}>
          <Text muted variant="small">
            {chapterStatusLabels[chapter.status]} · {countWords(chapter.text)} palavras
          </Text>
          <Button
            label={`Escrever ${chapter.title}`}
            icon="edit-3"
            onPress={() => router.push({ pathname: '/capitulo/[id]', params: { id: chapter.id } })}
          />
          <PickerField
            label={`Status de ${chapter.title}`}
            value={chapter.status}
            disabled={action.busy}
            options={Object.entries(chapterStatusLabels).map(([value, label]) => ({
              value,
              label,
            }))}
            onChange={(status) => {
              void action.run(() =>
                workspace.saveChapter({ ...chapter, status: status as typeof chapter.status }),
              );
            }}
          />
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            <IconButton
              label={`Subir ${chapter.title}`}
              icon="arrow-up"
              disabled={index === 0 || action.busy}
              onPress={() => reorder(index, -1)}
            />
            <IconButton
              label={`Descer ${chapter.title}`}
              icon="arrow-down"
              disabled={index === chapters.length - 1 || action.busy}
              onPress={() => reorder(index, 1)}
            />
            <IconButton
              label={`Duplicar ${chapter.title}`}
              icon="copy"
              disabled={action.busy}
              onPress={() => {
                void action.run(
                  () => workspace.duplicateChapter(chapter.id),
                  'Capítulo duplicado.',
                );
              }}
            />
            <IconButton
              label={`Remover ${chapter.title}`}
              icon="trash-2"
              disabled={action.busy}
              onPress={() =>
                Alert.alert(
                  'Mover capítulo para a lixeira?',
                  'O texto poderá ser restaurado pela lixeira.',
                  [
                    { text: 'Cancelar', style: 'cancel' },
                    {
                      text: 'Mover para lixeira',
                      style: 'destructive',
                      onPress: () => {
                        void action.run(() => workspace.remove('chapters', chapter.id));
                      },
                    },
                  ],
                )
              }
            />
          </View>
        </Section>
      ))}
    </Screen>
  );
}
