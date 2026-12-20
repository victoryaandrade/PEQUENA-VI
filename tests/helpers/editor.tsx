import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { TextInput, View } from 'react-native';

interface MockBridge {
  read: () => string;
  change: (value: string) => void;
  getHTML: () => Promise<string>;
  setContent: (value: string, options?: { emitUpdate?: boolean }) => void;
  insertContent: (value: string) => void;
  injectCSS: () => void;
  setEditable: (editable: boolean) => void;
}
// Simula somente a ponte nativa da WebView; telas, writer, Router e validações
// continuam sendo os da aplicação. Não valida o motor TipTap no dispositivo.
export function useEditorBridge(options: {
  initialContent: string;
  onChange: () => void;
}): MockBridge {
  const content = useRef(options.initialContent);
  const callback = useRef(options.onChange);
  useEffect(() => {
    callback.current = options.onChange;
  }, [options.onChange]);
  return useMemo(
    () => ({
      read: () => content.current,
      change: (value: string) => {
        content.current = value;
        callback.current();
      },
      getHTML: async () => content.current,
      setContent: (value: string, settings?: { emitUpdate?: boolean }) => {
        content.current = value;
        if (settings?.emitUpdate !== false) callback.current();
      },
      insertContent: (value: string) => {
        content.current += value;
        callback.current();
      },
      injectCSS: () => undefined,
      setEditable: () => undefined,
    }),
    [],
  );
}
export function RichText({ editor }: { editor: MockBridge }) {
  const [value, setValue] = useState(editor.read());
  return (
    <TextInput
      accessibilityLabel="Corpo do capítulo"
      value={value}
      onChangeText={(next) => {
        setValue(next);
        editor.change(next);
      }}
    />
  );
}
export function Toolbar() {
  return null;
}
export function EditorKeyboardAvoidingView({ children }: { children: ReactNode }) {
  return <View>{children}</View>;
}
