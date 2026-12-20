import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Field, Icon, IconButton, Text, type IconName } from './ui';
import { useTheme } from '@/shared/theme/ThemeProvider';

export function Feedback({
  busy,
  message,
  failed = false,
}: {
  busy?: boolean;
  message: string;
  failed?: boolean;
}) {
  const { colors } = useTheme();
  if (busy)
    return <ActivityIndicator accessibilityLabel="Salvando alteração" color={colors.text} />;
  return message ? (
    <Text
      accessibilityLiveRegion="polite"
      accessibilityRole={failed ? 'alert' : undefined}
      variant="small"
      style={{ color: failed ? colors.danger : colors.success }}
    >
      {message}
    </Text>
  ) : null;
}
export function Section({ title, children }: { title: string; children: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={{ gap: 16, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 24 }}>
      <Text variant="heading">{title}</Text>
      {children}
    </View>
  );
}
export function PickerField({
  label,
  value,
  options,
  onChange,
  disabled = false,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  return (
    <View style={{ gap: 8 }}>
      <Text>{label}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityValue={{
          text: options.find((option) => option.value === value)?.label ?? 'Selecionar',
        }}
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={() => setOpen(true)}
        style={{
          minHeight: 54,
          borderRadius: 12,
          borderColor: colors.border,
          borderWidth: 1,
          backgroundColor: colors.surface,
          padding: 16,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
        }}
      >
        <Text style={{ flex: 1 }}>
          {options.find((option) => option.value === value)?.label ?? 'Selecionar'}
        </Text>
        <Icon name="chevron-down" size={18} />
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: '#00000066' }}>
          <SafeAreaView
            edges={['bottom']}
            style={{
              maxHeight: '85%',
              backgroundColor: colors.background,
              borderTopLeftRadius: 24,
              borderTopRightRadius: 24,
            }}
          >
            <View style={{ padding: 24, gap: 16 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Text variant="heading" style={{ flex: 1 }}>
                  {label}
                </Text>
                <IconButton icon="x" label="Fechar opções" onPress={() => setOpen(false)} />
              </View>
              {options.length > 8 && (
                <Field label="Pesquisar opções" value={query} onChangeText={setQuery} />
              )}
              <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 8 }}>
                {options
                  .filter((option) =>
                    option.label
                      .toLocaleLowerCase('pt-BR')
                      .includes(query.toLocaleLowerCase('pt-BR')),
                  )
                  .map((option) => (
                    <Pressable
                      key={option.value}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: option.value === value }}
                      accessibilityLabel={option.label}
                      onPress={() => {
                        onChange(option.value);
                        setOpen(false);
                        setQuery('');
                      }}
                      style={{
                        minHeight: 50,
                        borderRadius: 12,
                        backgroundColor: option.value === value ? colors.quiet : colors.surface,
                        padding: 14,
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 12,
                      }}
                    >
                      <Text style={{ flex: 1 }}>{option.label}</Text>
                      {option.value === value && <Icon name="check" size={18} />}
                    </Pressable>
                  ))}
              </ScrollView>
            </View>
          </SafeAreaView>
        </View>
      </Modal>
    </View>
  );
}
export function ActionSheet({
  title,
  visible,
  onClose,
  actions,
}: {
  title: string;
  visible: boolean;
  onClose: () => void;
  actions: { label: string; icon?: IconName; onPress: () => void; disabled?: boolean }[];
}) {
  const { colors } = useTheme();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: '#00000066' }}>
        <SafeAreaView
          edges={['bottom']}
          style={{
            maxHeight: '85%',
            borderTopLeftRadius: 24,
            borderTopRightRadius: 24,
            backgroundColor: colors.background,
          }}
        >
          <ScrollView contentContainerStyle={{ padding: 24, gap: 12 }}>
            <Text variant="heading">{title}</Text>
            {actions.map((action) => (
              <Button
                key={action.label}
                label={action.label}
                icon={action.icon}
                disabled={action.disabled}
                variant="secondary"
                onPress={() => {
                  onClose();
                  action.onPress();
                }}
              />
            ))}
            <Button label="Fechar" variant="quiet" onPress={onClose} />
          </ScrollView>
        </SafeAreaView>
      </View>
    </Modal>
  );
}
