import { View } from 'react-native';
import { EmptyState, Header, Icon, Screen, Text } from '@/shared/components/ui';
import { useTheme } from '@/shared/theme/ThemeProvider';

export function AudioScreen() {
  const { colors } = useTheme();
  return (
    <Screen>
      <Header title="Áudios" subtitle="Às vezes, uma história começa pela voz." />
      <EmptyState
        icon="mic"
        title="Um espaço para a sua voz"
        description="Gravação e transcrição offline estão previstas para a próxima etapa do Pequena Vi. Ainda não estão disponíveis nesta versão."
      />
      <View style={{ padding: 22, backgroundColor: colors.quiet, borderRadius: 18, gap: 14 }}>
        <Icon name="shield" />
        <Text variant="heading">Suas palavras, com você.</Text>
        <Text muted>
          A transcrição será feita no celular, com um modelo em português baixado uma única vez. O
          áudio original será preservado.
        </Text>
      </View>
      <Text muted variant="small">
        O microfone só será solicitado quando você iniciar uma gravação.
      </Text>
    </Screen>
  );
}
