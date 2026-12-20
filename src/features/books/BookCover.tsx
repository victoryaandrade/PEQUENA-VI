import { Image, Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/shared/components/ui';
import { fonts } from '@/shared/theme/ThemeProvider';
import type { Book, BookColor } from '@/shared/types/workspace';
import type { BookSettings } from '@/shared/types/studio';
import { useWorkspace } from '@/features/workspace/WorkspaceProvider';

export const coverColors: Record<BookColor, { background: string; text: string; line: string }> = {
  clay: { background: '#8A5141', text: '#FFF2E2', line: '#BD8A70' },
  forest: { background: '#40564D', text: '#F5EFDC', line: '#7B9586' },
  sand: { background: '#D8C6A8', text: '#493630', line: '#B39B78' },
};

export function BookCover({
  book,
  onPress,
  compact = false,
}: {
  book: Pick<Book, 'title' | 'color'> & { settings?: Partial<BookSettings> };
  onPress?: () => void;
  compact?: boolean;
}) {
  const palette = coverColors[book.color];
  const { files } = useWorkspace();
  const cover = files?.find((file) => file.id === book.settings?.coverFileId && file.localUri);
  const content = (
    <View
      style={{
        minHeight: compact ? 156 : 224,
        backgroundColor: book.settings?.coverBackgroundColor || palette.background,
        borderRadius: 4,
        borderTopRightRadius: 12,
        borderBottomRightRadius: 12,
        padding: compact ? 16 : 22,
        justifyContent: 'space-between',
        overflow: 'hidden',
      }}
    >
      {cover?.localUri && (
        <>
          <Image
            source={{ uri: cover.localUri }}
            style={StyleSheet.absoluteFill}
            resizeMode="cover"
          />
          <View style={[StyleSheet.absoluteFill, { backgroundColor: '#00000055' }]} />
        </>
      )}
      <View
        style={{
          position: 'absolute',
          left: 7,
          top: 0,
          bottom: 0,
          width: 1,
          backgroundColor: palette.line,
        }}
      />
      <View style={{ width: 28, height: 3, backgroundColor: palette.line, marginTop: 5 }} />
      <Text
        variant={compact ? 'reading' : 'heading'}
        numberOfLines={4}
        style={{
          color: book.settings?.coverTextColor || (cover ? '#FFFCF8' : palette.text),
          fontFamily: book.settings?.font === 'sans' ? fonts.strong : fonts.title,
        }}
      >
        {book.settings?.coverTitle || book.title}
      </Text>
      <View style={{ height: 1, backgroundColor: palette.line, width: '45%' }} />
      {book.settings?.author ? (
        <Text
          variant="small"
          numberOfLines={2}
          style={{ color: book.settings.coverTextColor || (cover ? '#FFFCF8' : palette.text) }}
        >
          {book.settings.author}
        </Text>
      ) : null}
    </View>
  );
  return onPress ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Abrir livro ${book.title}`}
      onPress={onPress}
      style={({ pressed }) => ({ flex: 1, opacity: pressed ? 0.75 : 1 })}
    >
      {content}
    </Pressable>
  ) : (
    content
  );
}
