import { useState } from 'react';
import { Alert, FlatList, Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useWorkspace } from '@/features/workspace/WorkspaceProvider';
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
import { useTheme } from '@/shared/theme/ThemeProvider';
import { formatDate, matchesSearch } from '@/shared/utils/text';
import type { Idea } from '@/shared/types/workspace';
import { normalizeIdea } from '@/features/workspace/normalize';
import { PickerField } from '@/shared/components/forms';

export function IdeasScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { ideas, favoriteIdea, removeIdea } = useWorkspace();
  const [query, setQuery] = useState('');
  const [favorites, setFavorites] = useState(false);
  const [category, setCategory] = useState('');
  const [busy, setBusy] = useState(false);
  const filtered = ideas.filter(
    (idea) =>
      (!favorites || idea.favorite) &&
      (!category || normalizeIdea(idea).category === category) &&
      matchesSearch(
        query,
        idea.title,
        idea.body,
        normalizeIdea(idea).category,
        ...normalizeIdea(idea).tags,
      ),
  );
  async function perform(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    try {
      await action();
    } catch {
      Alert.alert('Alteração não salva', 'Verifique o espaço do dispositivo e tente novamente.');
    } finally {
      setBusy(false);
    }
  }
  function remove(idea: Idea) {
    Alert.alert('Remover ideia?', 'A ideia sairá da lista e poderá ser restaurada pela lixeira.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Remover',
        style: 'destructive',
        onPress: () => void perform(() => removeIdea(idea.id)),
      },
    ]);
  }
  return (
    <Screen scroll={false}>
      <Header
        title="Ideias"
        subtitle="Guarde agora. Descubra o que nasce depois."
        action={
          <IconButton
            label="Registrar ideia"
            icon="plus"
            onPress={() => router.push('/ideia/nova')}
          />
        }
      />
      {ideas.length > 0 && (
        <>
          <Field
            label="Pesquisar ideias"
            value={query}
            onChangeText={setQuery}
            placeholder="Uma palavra, uma lembrança…"
            returnKeyType="search"
          />
          <PickerField
            label="Categoria das ideias"
            value={category}
            options={[
              { value: '', label: 'Todas as categorias' },
              ...[
                ...new Set(ideas.map((idea) => normalizeIdea(idea).category).filter(Boolean)),
              ].map((value) => ({ value, label: value })),
            ]}
            onChange={setCategory}
          />
          <View style={styles.between}>
            <Text muted variant="small">
              {filtered.length} {filtered.length === 1 ? 'ideia guardada' : 'ideias guardadas'}
            </Text>
            <IconButton
              label="Mostrar apenas favoritas"
              icon="star"
              selected={favorites}
              onPress={() => setFavorites(!favorites)}
            />
          </View>
        </>
      )}
      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ gap: 16, paddingBottom: 24 }}
        renderItem={({ item }) => (
          <View
            style={{
              backgroundColor: colors.surface,
              borderRadius: 16,
              borderWidth: 1,
              borderColor: colors.border,
              padding: 18,
              gap: 12,
            }}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Editar ideia ${item.title}`}
              onPress={() => router.push({ pathname: '/ideia/[id]', params: { id: item.id } })}
              style={{ gap: 10 }}
            >
              <Text variant="heading">{item.title}</Text>
              <Text muted numberOfLines={4}>
                {item.body}
              </Text>
            </Pressable>
            <View style={styles.between}>
              <Text variant="small" muted>
                {formatDate(item.updatedAt)}
              </Text>
              <View style={{ flexDirection: 'row' }}>
                <IconButton
                  label={item.favorite ? `Desfavoritar ${item.title}` : `Favoritar ${item.title}`}
                  icon="star"
                  selected={item.favorite}
                  disabled={busy}
                  onPress={() => void perform(() => favoriteIdea(item))}
                />
                <IconButton
                  label={`Remover ${item.title}`}
                  icon="trash-2"
                  disabled={busy}
                  onPress={() => remove(item)}
                />
              </View>
            </View>
          </View>
        )}
        ListEmptyComponent={
          <EmptyState
            icon="edit-3"
            title={query || favorites ? 'Nenhuma ideia por aqui' : 'Não deixe a ideia passar'}
            description={
              query || favorites
                ? 'Experimente outra pesquisa ou desative o filtro de favoritas.'
                : 'Uma frase, uma cena, um pensamento. Você pode começar sem ter um livro.'
            }
          >
            {!query && !favorites && (
              <Button
                label="Registrar minha primeira ideia"
                icon="plus"
                onPress={() => router.push('/ideia/nova')}
              />
            )}
          </EmptyState>
        }
      />
    </Screen>
  );
}
