import mockSafeAreaContext from 'react-native-safe-area-context/jest/mock';
jest.mock('react-native-safe-area-context', () => mockSafeAreaContext);
jest.mock('react-native-webview', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return { __esModule: true, default: View, WebView: View };
});
jest.mock('@10play/tentap-editor', () => jest.requireActual('./helpers/editor'));
jest.mock('@/features/auth/AuthProvider', () => ({
  AuthProvider: ({ children }: { children: import('react').ReactNode }) => children,
  useAuth: () => ({
    session: null,
    configured: false,
    recovering: false,
    completeRecovery: jest.fn(),
    signOut: jest.fn(),
  }),
}));
