import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, type IconName } from '@/shared/components/ui';
import { fonts, useTheme } from '@/shared/theme/ThemeProvider';

const tabs: { name: string; title: string; icon: IconName }[] = [
  { name: 'index', title: 'Início', icon: 'home' },
  { name: 'biblioteca', title: 'Biblioteca', icon: 'book-open' },
  { name: 'ideias', title: 'Ideias', icon: 'edit-3' },
  { name: 'audios', title: 'Áudios', icon: 'mic' },
  { name: 'perfil', title: 'Perfil', icon: 'user' },
];
export default function TabLayout() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarHideOnKeyboard: true,
        tabBarActiveTintColor: colors.text,
        tabBarInactiveTintColor: colors.secondary,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          height: 64 + insets.bottom,
          paddingTop: 8,
          paddingBottom: Math.max(insets.bottom, 8),
        },
        tabBarItemStyle: { minHeight: 48 },
        tabBarLabelStyle: { fontFamily: fonts.medium, fontSize: 11, marginTop: 3 },
      }}
    >
      {tabs.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: tab.title,
            tabBarAccessibilityLabel: tab.title,
            tabBarIcon: ({ color, size }) => <Icon name={tab.icon} color={color} size={size - 2} />,
          }}
        />
      ))}
    </Tabs>
  );
}
