import { Pressable, View } from 'react-native';
import { Text } from '@/shared/components/ui';
import { fonts } from '@/shared/theme/ThemeProvider';
import type { Book, BookColor } from '@/shared/types/workspace';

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
  book: Pick<Book, 'title' | 'color'>;
  onPress?: () => void;
  compact?: boolean;
}) {
  const palette = coverColors[book.color];
  const cover = (
    <View
      style={{
        minHeight: compact ? 156 : 224,
        backgroundColor: palette.background,
        borderRadius: 4,
        borderTopRightRadius: 12,
        borderBottomRightRadius: 12,
        padding: compact ? 16 : 22,
        justifyContent: 'space-between',
        overflow: 'hidden',
      }}
    >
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
        style={{ color: palette.text, fontFamily: fonts.title }}
      >
        {book.title}
      </Text>
      <View style={{ height: 1, backgroundColor: palette.line, width: '45%' }} />
    </View>
  );
  return onPress ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Abrir livro ${book.title}`}
      onPress={onPress}
      style={({ pressed }) => ({ flex: 1, opacity: pressed ? 0.75 : 1 })}
    >
      {cover}
    </Pressable>
  ) : (
    cover
  );
}
