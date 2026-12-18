import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useWorkspace } from '@/features/workspace/WorkspaceProvider';
import { Header, Icon, Screen, Text } from '@/shared/components/ui';
import { useTheme } from '@/shared/theme/ThemeProvider';
import type { Preferences, ThemeMode } from '@/shared/types/workspace';

function Choice({
  label,
  selected,
  disabled,
  onPress,
}: {
  label: string;
  selected: boolean;
  disabled: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={label}
      accessibilityState={{ checked: selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 52,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 16,
        paddingVertical: 12,
        borderRadius: 12,
        backgroundColor: selected ? colors.quiet : colors.surface,
        opacity: pressed || disabled ? 0.6 : 1,
      })}
    >
      <Text>{label}</Text>
      <Icon name={selected ? 'check-circle' : 'circle'} size={19} />
    </Pressable>
  );
}

export function ProfileScreen() {
  const { preferences, setPreferences, books, ideas } = useWorkspace();
  const { colors } = useTheme();
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');
  async function save(update: Partial<Preferences>) {
    if (busy) return;
    setBusy(true);
    setFeedback('');
    try {
      await setPreferences({ ...preferences, ...update });
      setFeedback('Preferência salva neste dispositivo.');
    } catch {
      setFeedback('Não foi possível salvar. Tente novamente.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <Screen>
      <Header title="Seu espaço" subtitle="Deixe a escrita confortável para você." />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 18, paddingVertical: 8 }}>
        <View style={{ backgroundColor: colors.quiet, borderRadius: 24, padding: 20 }}>
          <Icon name="feather" size={30} />
        </View>
        <View style={{ flex: 1, gap: 4 }}>
          <Text variant="heading">Escrita local</Text>
          <Text muted variant="small">
            {books.length} {books.length === 1 ? 'livro' : 'livros'} e {ideas.length}{' '}
            {ideas.length === 1 ? 'ideia' : 'ideias'}
          </Text>
        </View>
      </View>
      <View style={{ gap: 12 }}>
        <Text variant="heading">Aparência</Text>
        <Text muted variant="small">
          Escolha o ambiente que combina com o seu momento.
        </Text>
        <View accessibilityRole="radiogroup" accessibilityLabel="Tema" style={{ gap: 8 }}>
          {(
            [
              { value: 'system', label: 'Acompanhar o dispositivo' },
              { value: 'light', label: 'Papel claro' },
              { value: 'dark', label: 'Leitura à noite' },
            ] as { value: ThemeMode; label: string }[]
          ).map(({ value, label }) => (
            <Choice
              key={value}
              label={label}
              selected={preferences.theme === value}
              disabled={busy}
              onPress={() => void save({ theme: value })}
            />
          ))}
        </View>
      </View>
      <View style={{ gap: 12 }}>
        <Text variant="heading">Tamanho do texto</Text>
        <View
          accessibilityRole="radiogroup"
          accessibilityLabel="Tamanho do texto"
          style={{ gap: 8 }}
        >
          <Choice
            label="Confortável"
            selected={preferences.textSize === 'regular'}
            disabled={busy}
            onPress={() => void save({ textSize: 'regular' })}
          />
          <Choice
            label="Ampliado"
            selected={preferences.textSize === 'large'}
            disabled={busy}
            onPress={() => void save({ textSize: 'large' })}
          />
        </View>
        <View
          style={{
            borderLeftWidth: 2,
            borderLeftColor: colors.accent,
            paddingLeft: 18,
            marginTop: 6,
          }}
        >
          <Text variant="reading">Há histórias que só você pode escrever.</Text>
        </View>
      </View>
      {feedback !== '' && (
        <Text accessibilityLiveRegion="polite" variant="small">
          {feedback}
        </Text>
      )}
      <View style={{ padding: 22, backgroundColor: colors.quiet, borderRadius: 18, gap: 12 }}>
        <Icon name="hard-drive" />
        <Text variant="heading">Onde suas ideias ficam</Text>
        <Text muted>
          Os dados desta versão ficam apenas neste dispositivo. Remover o aplicativo pode apagá-los.
          Conta, backup e sincronização ainda não estão disponíveis.
        </Text>
      </View>
      <View style={{ gap: 6 }}>
        <Text variant="reading">Escreva sem perder suas ideias.</Text>
        <Text variant="small" muted>
          Escreva · versão 0.1.0 · Estrutura inicial
        </Text>
      </View>
    </Screen>
  );
}
