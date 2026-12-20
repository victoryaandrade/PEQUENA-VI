import { useMemo, useState } from 'react';
import { Alert, FlatList, Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useWorkspace } from '@/features/workspace/WorkspaceProvider';
import { BookCover } from './BookCover';
import {
  Button,
  EmptyState,
  Field,
  Header,
  IconButton,
  Screen,
  styles,
  Text,
} from '@/shared/components/ui';
import { countWords, formatDate, matchesSearch } from '@/shared/utils/text';
import { ActionSheet, Feedback, PickerField } from '@/shared/components/forms';
import { useAction } from '@/shared/hooks/useAction';
import { normalizeBook } from '@/features/workspace/normalize';
import { bookStatusLabels } from '@/shared/types/studio';
import type { Book } from '@/shared/types/workspace';

export function LibraryScreen() {
  const router = useRouter();
  const { books, chapters = [], patchBook, duplicateBook, remove } = useWorkspace();
  const action = useAction();
  const [query, setQuery] = useState('');
  const [grid, setGrid] = useState(true);
  const [alphabetical, setAlphabetical] = useState(false);
  const [filter, setFilter] = useState('active');
  const [selected, setSelected] = useState<Book | null>(null);
  const filtered = useMemo(() => {
    const result = books.filter((item) => {
      const book = normalizeBook(item);
      const visible =
        filter === 'all' ||
        (filter === 'active'
          ? book.status !== 'archived'
          : filter === 'favorites'
            ? book.favorite
            : book.status === filter);
      return (
        visible &&
        matchesSearch(query, book.title, book.synopsis, book.settings.author, book.settings.genre)
      );
    });
    return alphabetical ? result.sort((a, b) => a.title.localeCompare(b.title, 'pt-BR')) : result;
  }, [books, query, alphabetical, filter]);
  const chosen = selected ? normalizeBook(selected) : null;
  function removeBook(book: Book) {
    Alert.alert(
      'Mover livro para a lixeira?',
      'O livro e seus capítulos poderão ser restaurados pela lixeira.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Mover para lixeira',
          style: 'destructive',
          onPress: () => {
            void action.run(() => remove('books', book.id), 'Livro movido para a lixeira.');
          },
        },
      ],
    );
  }
  return (
    <Screen scroll={false}>
      <Header
        title="Biblioteca"
        subtitle="Histórias que levam a sua assinatura."
        action={
          <IconButton label="Criar livro" icon="plus" onPress={() => router.push('/novo-livro')} />
        }
      />
      <Feedback busy={action.busy} message={action.message} failed={action.failed} />
      {books.length > 0 && (
        <>
          <Field
            label="Pesquisar livros"
            value={query}
            onChangeText={setQuery}
            placeholder="Título ou sinopse"
            returnKeyType="search"
          />
          <PickerField
            label="Filtrar livros"
            value={filter}
            onChange={setFilter}
            options={[
              { value: 'active', label: 'Em atividade' },
              { value: 'all', label: 'Todos os livros' },
              { value: 'favorites', label: 'Favoritos' },
              ...Object.entries(bookStatusLabels).map(([value, label]) => ({ value, label })),
            ]}
          />
          <View style={styles.between}>
            <Text variant="small" muted>
              {filtered.length} {filtered.length === 1 ? 'livro' : 'livros'}
            </Text>
            <View style={{ flexDirection: 'row' }}>
              <IconButton
                label={alphabetical ? 'Ordenar pelos mais recentes' : 'Ordenar por título'}
                icon="type"
                selected={alphabetical}
                onPress={() => setAlphabetical(!alphabetical)}
              />
              <IconButton
                label={grid ? 'Mostrar em lista' : 'Mostrar em grade'}
                icon={grid ? 'list' : 'grid'}
                onPress={() => setGrid(!grid)}
              />
            </View>
          </View>
        </>
      )}
      <FlatList
        key={grid ? 'grid' : 'list'}
        data={filtered}
        keyExtractor={(item) => item.id}
        numColumns={grid ? 2 : 1}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ gap: 24, paddingBottom: 24 }}
        columnWrapperStyle={grid ? { justifyContent: 'space-between' } : undefined}
        renderItem={({ item }) =>
          grid ? (
            <View style={{ width: '47%', gap: 10 }}>
              <BookCover
                book={item}
                onPress={() => router.push({ pathname: '/livro/[id]', params: { id: item.id } })}
              />
              <View style={styles.between}>
                <Text variant="small" muted style={{ flex: 1 }}>
                  {bookStatusLabels[normalizeBook(item).status]}
                  {normalizeBook(item).favorite ? ' · Favorito' : ''}
                </Text>
                <IconButton
                  label={`Ações para ${item.title}`}
                  icon="more-horizontal"
                  disabled={action.busy}
                  onPress={() => setSelected(item)}
                />
              </View>
              <Text variant="small" muted>
                {chapters
                  .filter((chapter) => chapter.bookId === item.id)
                  .reduce((total, chapter) => total + countWords(chapter.text), 0)}{' '}
                palavras
              </Text>
            </View>
          ) : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Abrir livro ${item.title}`}
              onPress={() => router.push({ pathname: '/livro/[id]', params: { id: item.id } })}
              style={{ flexDirection: 'row', gap: 18, alignItems: 'center' }}
            >
              <View style={{ width: 112 }}>
                <BookCover compact book={item} />
              </View>
              <View style={{ flex: 1, gap: 8 }}>
                <Text variant="heading">{item.title}</Text>
                <Text muted numberOfLines={3}>
                  {item.synopsis || 'Ideia inicial'}
                </Text>
                <Text muted variant="small">
                  Atualizado em {formatDate(item.updatedAt)}
                </Text>
              </View>
              <IconButton
                label={`Ações para ${item.title}`}
                icon="more-horizontal"
                disabled={action.busy}
                onPress={() => setSelected(item)}
              />
            </Pressable>
          )
        }
        ListEmptyComponent={
          <EmptyState
            icon="book-open"
            title={
              query || filter !== 'active'
                ? 'Nenhum livro encontrado'
                : 'Uma estante de possibilidades'
            }
            description={
              query || filter !== 'active'
                ? 'Tente outro título ou uma palavra da sinopse.'
                : 'Cada livro começa com uma página em branco. Qual história você quer contar?'
            }
          >
            {!query && (
              <Button label="Criar livro" icon="plus" onPress={() => router.push('/novo-livro')} />
            )}
          </EmptyState>
        }
      />
      <ActionSheet
        visible={!!chosen}
        title={chosen?.title ?? 'Livro'}
        onClose={() => setSelected(null)}
        actions={
          !chosen
            ? []
            : [
                {
                  label: 'Abrir capítulos',
                  icon: 'book-open',
                  onPress: () =>
                    router.push({ pathname: '/capitulos/[bookId]', params: { bookId: chosen.id } }),
                },
                {
                  label: chosen.favorite ? 'Desfavoritar livro' : 'Favoritar livro',
                  icon: 'star',
                  onPress: () => {
                    void action.run(() => patchBook(chosen, { favorite: !chosen.favorite }));
                  },
                },
                {
                  label: chosen.status === 'archived' ? 'Reativar livro' : 'Arquivar livro',
                  icon: 'archive',
                  onPress: () => {
                    void action.run(() =>
                      patchBook(chosen, {
                        status: chosen.status === 'archived' ? 'idea' : 'archived',
                      }),
                    );
                  },
                },
                {
                  label: 'Duplicar livro',
                  icon: 'copy',
                  onPress: () => {
                    void action.run(
                      () => duplicateBook(chosen.id),
                      'Cópia completa do livro criada.',
                    );
                  },
                },
                {
                  label: 'Personalizar livro',
                  icon: 'sliders',
                  onPress: () =>
                    router.push({
                      pathname: '/personalizar/[bookId]',
                      params: { bookId: chosen.id },
                    }),
                },
                {
                  label: 'Prévia e exportação',
                  icon: 'share',
                  onPress: () =>
                    router.push({ pathname: '/previa/[bookId]', params: { bookId: chosen.id } }),
                },
                {
                  label: 'Mover para a lixeira',
                  icon: 'trash-2',
                  onPress: () => removeBook(chosen),
                },
              ]
        }
      />
    </Screen>
  );
}
