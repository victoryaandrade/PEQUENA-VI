import { Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useWorkspace } from '@/features/workspace/WorkspaceProvider';
import { BookCover } from '@/features/books/BookCover';
import { Button, Icon, Screen, styles, Text } from '@/shared/components/ui';
import { useTheme } from '@/shared/theme/ThemeProvider';

export function HomeScreen() {
  const router = useRouter();
  const { books, ideas } = useWorkspace();
  const { colors } = useTheme();
  const latest = books[0];
  return (
    <Screen>
      <View style={styles.between}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Icon name="feather" size={25} />
          <Text variant="heading">Pequena Vi</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Ver armazenamento local e preferências"
          onPress={() => router.push('/perfil')}
          style={{ paddingVertical: 12, paddingLeft: 12 }}
        >
          <Text variant="small" muted>
            Neste dispositivo
          </Text>
        </Pressable>
      </View>
      <View style={{ gap: 14, paddingTop: 12, paddingBottom: 4 }}>
        <Text muted>Seu espaço de escrita</Text>
        <Text variant="title" accessibilityRole="header">
          Toda história começa{'\n'}com uma ideia.
        </Text>
        <Text muted style={{ maxWidth: 340 }}>
          Um lugar tranquilo para guardar o que você ainda vai contar.
        </Text>
      </View>
      {latest ? (
        <View style={{ backgroundColor: colors.quiet, borderRadius: 20, padding: 22, gap: 18 }}>
          <Text variant="small" muted>
            Seu livro mais recente
          </Text>
          <View style={{ flexDirection: 'row', gap: 20, alignItems: 'center' }}>
            <View style={{ width: 112 }}>
              <BookCover compact book={latest} />
            </View>
            <View style={{ flex: 1, gap: 14 }}>
              <Text variant="heading">{latest.title}</Text>
              <Text variant="small" muted numberOfLines={3}>
                {latest.synopsis || 'As primeiras ideias de uma nova história.'}
              </Text>
            </View>
          </View>
          <Button
            label="Abrir meu livro"
            onPress={() => router.push({ pathname: '/livro/[id]', params: { id: latest.id } })}
            icon="book-open"
          />
        </View>
      ) : (
        <View style={{ backgroundColor: colors.quiet, padding: 26, borderRadius: 20, gap: 20 }}>
          <Icon name="book-open" size={34} />
          <Text variant="heading">Dê um lugar à sua história.</Text>
          <Text muted>Comece pelo título. O restante pode nascer no seu tempo.</Text>
          <Button
            label="Criar meu primeiro livro"
            icon="plus"
            onPress={() => router.push('/novo-livro')}
          />
        </View>
      )}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        <View style={{ flex: 1, minWidth: 140 }}>
          <Button
            label="Guardar ideia"
            icon="edit-3"
            variant="secondary"
            onPress={() => router.push('/ideia/nova')}
          />
        </View>
        <View style={{ flex: 1, minWidth: 140 }}>
          <Button
            label="Minha biblioteca"
            icon="book"
            variant="secondary"
            onPress={() => router.push('/biblioteca')}
          />
        </View>
      </View>
      {ideas.length > 0 && (
        <View style={{ gap: 16 }}>
          <View style={styles.between}>
            <Text variant="heading">Ideias que chegaram</Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push('/ideias')}
              style={{ padding: 12 }}
            >
              <Text variant="small">Ver todas</Text>
            </Pressable>
          </View>
          {ideas.slice(0, 2).map((idea) => (
            <Pressable
              key={idea.id}
              accessibilityRole="button"
              accessibilityLabel={`Editar ideia ${idea.title}`}
              onPress={() => router.push({ pathname: '/ideia/[id]', params: { id: idea.id } })}
              style={{
                borderLeftWidth: 2,
                borderLeftColor: colors.accent,
                paddingLeft: 18,
                gap: 6,
                paddingVertical: 6,
              }}
            >
              <Text>{idea.title}</Text>
              <Text muted variant="small" numberOfLines={2}>
                {idea.body}
              </Text>
            </Pressable>
          ))}
        </View>
      )}
      <View style={{ borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 24, gap: 8 }}>
        <Text variant="reading">Escreva sem perder suas ideias.</Text>
        <Text variant="small" muted>
          Livros e ideias salvos localmente. A sincronização com sua conta chegará em uma próxima
          etapa.
        </Text>
      </View>
    </Screen>
  );
}
