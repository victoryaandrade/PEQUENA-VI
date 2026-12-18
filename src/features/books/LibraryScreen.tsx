import { useMemo, useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';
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
import { formatDate, matchesSearch } from '@/shared/utils/text';

export function LibraryScreen() {
  const router = useRouter();
  const { books } = useWorkspace();
  const [query, setQuery] = useState('');
  const [grid, setGrid] = useState(true);
  const [alphabetical, setAlphabetical] = useState(false);
  const filtered = useMemo(() => {
    const result = books.filter((book) => matchesSearch(query, book.title, book.synopsis));
    return alphabetical ? result.sort((a, b) => a.title.localeCompare(b.title, 'pt-BR')) : result;
  }, [books, query, alphabetical]);
  return (
    <Screen scroll={false}>
      <Header
        title="Biblioteca"
        subtitle="Histórias que levam a sua assinatura."
        action={
          <IconButton label="Criar livro" icon="plus" onPress={() => router.push('/novo-livro')} />
        }
      />
      {books.length > 0 && (
        <>
          <Field
            label="Pesquisar livros"
            value={query}
            onChangeText={setQuery}
            placeholder="Título ou sinopse"
            returnKeyType="search"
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
              <Text variant="small" muted>
                Ideia inicial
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
            </Pressable>
          )
        }
        ListEmptyComponent={
          <EmptyState
            icon="book-open"
            title={query ? 'Nenhum livro encontrado' : 'Uma estante de possibilidades'}
            description={
              query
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
    </Screen>
  );
}
