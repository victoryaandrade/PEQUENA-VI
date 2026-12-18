import type { ComponentProps, ReactNode } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text as NativeText,
  TextInput,
  View,
  type TextProps,
  type TextInputProps,
  type ColorValue,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Feather from '@expo/vector-icons/Feather';
import { fonts, useTheme } from '@/shared/theme/ThemeProvider';

export type IconName = ComponentProps<typeof Feather>['name'];
export function Icon({
  name,
  size = 22,
  color,
}: {
  name: IconName;
  size?: number;
  color?: ColorValue;
}) {
  const { colors } = useTheme();
  return (
    <Feather
      name={name}
      size={size}
      color={(typeof color === 'number' ? undefined : color) ?? colors.text}
      accessible={false}
    />
  );
}

export function Text({
  variant = 'body',
  muted = false,
  style,
  ...props
}: TextProps & { variant?: 'body' | 'small' | 'title' | 'heading' | 'reading'; muted?: boolean }) {
  const { colors, largeText } = useTheme();
  const size =
    { body: 16, small: 13, title: 34, heading: 23, reading: 19 }[variant] + (largeText ? 2 : 0);
  const serif = ['title', 'heading', 'reading'].includes(variant);
  return (
    <NativeText
      {...props}
      style={[
        {
          color: muted ? colors.secondary : colors.text,
          fontFamily: serif ? (variant === 'reading' ? fonts.reading : fonts.title) : fonts.body,
          fontSize: size,
          lineHeight: size * (serif ? 1.4 : 1.5),
        },
        style,
      ]}
    />
  );
}

export function Screen({
  children,
  scroll = true,
  topInset = true,
}: {
  children: ReactNode;
  scroll?: boolean;
  topInset?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <SafeAreaView
      edges={topInset ? ['top', 'left', 'right'] : ['left', 'right', 'bottom']}
      style={{ flex: 1, backgroundColor: colors.background }}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        {scroll ? (
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.page}>
            {children}
          </ScrollView>
        ) : (
          <View style={[styles.page, { flex: 1 }]}>{children}</View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function Button({
  label,
  onPress,
  icon,
  variant = 'primary',
  loading = false,
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  icon?: IconName;
  variant?: 'primary' | 'secondary' | 'quiet';
  loading?: boolean;
  disabled?: boolean;
}) {
  const { colors } = useTheme();
  const foreground = variant === 'primary' ? colors.buttonText : colors.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 52,
        maxWidth: '100%',
        borderRadius: 14,
        paddingHorizontal: 18,
        paddingVertical: 14,
        flexDirection: 'row',
        gap: 10,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor:
          variant === 'primary'
            ? colors.text
            : variant === 'secondary'
              ? colors.quiet
              : 'transparent',
        opacity: pressed || disabled ? 0.6 : 1,
      })}
    >
      {loading ? (
        <ActivityIndicator color={foreground} />
      ) : (
        icon && <Icon name={icon} color={foreground} size={19} />
      )}
      <Text
        style={{ color: foreground, fontFamily: fonts.strong, flexShrink: 1, textAlign: 'center' }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function IconButton({
  label,
  icon,
  onPress,
  selected = false,
  disabled = false,
}: {
  label: string;
  icon: IconName;
  onPress: () => void;
  selected?: boolean;
  disabled?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected, disabled }}
      hitSlop={4}
      style={({ pressed }) => ({
        minWidth: 48,
        minHeight: 48,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: pressed || disabled ? 0.5 : 1,
        borderRadius: 16,
        backgroundColor: selected ? colors.accentSoft : 'transparent',
      })}
    >
      <Icon name={icon} color={selected ? colors.accent : colors.text} size={21} />
    </Pressable>
  );
}

export function Field({
  label,
  error,
  style,
  ...props
}: TextInputProps & { label: string; error?: string }) {
  const { colors, largeText } = useTheme();
  return (
    <View style={{ gap: 8 }}>
      <Text>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.secondary}
        {...props}
        style={[
          {
            color: colors.text,
            backgroundColor: colors.surface,
            borderColor: error ? colors.danger : colors.border,
            borderWidth: 1,
            borderRadius: 12,
            padding: 16,
            minHeight: 54,
            fontFamily: fonts.body,
            fontSize: largeText ? 18 : 16,
            textAlignVertical: props.multiline ? 'top' : 'center',
          },
          style,
        ]}
      />
      {error && (
        <Text accessibilityRole="alert" style={{ color: colors.danger }} variant="small">
          {error}
        </Text>
      )}
    </View>
  );
}

export function Header({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <View style={{ gap: 8, marginBottom: 8 }}>
      <View style={styles.between}>
        <Text variant="title" accessibilityRole="header" style={{ flex: 1 }}>
          {title}
        </Text>
        {action}
      </View>
      {subtitle && <Text muted>{subtitle}</Text>}
    </View>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  children,
}: {
  icon: IconName;
  title: string;
  description: string;
  children?: ReactNode;
}) {
  const { colors } = useTheme();
  return (
    <View style={{ gap: 20, alignItems: 'center', paddingVertical: 36, paddingHorizontal: 12 }}>
      <View
        style={{
          width: 76,
          height: 76,
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: 24,
          backgroundColor: colors.quiet,
        }}
      >
        <Icon name={icon} size={30} />
      </View>
      <Text variant="heading" style={{ textAlign: 'center' }}>
        {title}
      </Text>
      <Text muted style={{ textAlign: 'center', maxWidth: 340 }}>
        {description}
      </Text>
      {children}
    </View>
  );
}

export const styles = StyleSheet.create({
  page: {
    padding: 24,
    gap: 24,
    width: '100%',
    maxWidth: 720,
    alignSelf: 'center',
    paddingBottom: 36,
  },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
});
