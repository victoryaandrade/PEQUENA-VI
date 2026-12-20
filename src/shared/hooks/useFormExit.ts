import { useEffect, useState } from 'react';
import { Alert } from 'react-native';
import { usePreventRemove, useRouter } from 'expo-router';

export function useFormExit(
  dirty: boolean,
  destination: '/biblioteca' | '/ideias',
  options?: { onDiscard?: () => Promise<void> },
) {
  const router = useRouter();
  const [exit, setExit] = useState<'editing' | 'saved' | 'discarded'>('editing');
  usePreventRemove(dirty && exit === 'editing', ({ repeat }) => {
    Alert.alert('Sair sem salvar?', 'As alterações deste formulário ainda não foram confirmadas.', [
      { text: 'Continuar escrevendo', style: 'cancel' },
      {
        text: 'Descartar alterações',
        style: 'destructive',
        onPress: () => {
          const discard = options?.onDiscard?.() ?? Promise.resolve();
          void discard.then(
            () => {
              setExit('discarded');
              repeat();
            },
            () => {
              Alert.alert(
                'Não foi possível descartar',
                'Seus dados foram preservados. Tente novamente.',
              );
            },
          );
        },
      },
    ]);
  });
  useEffect(() => {
    if (exit === 'saved') {
      if (router.canGoBack()) router.back();
      else router.replace(destination);
    }
  }, [exit, router, destination]);
  return () => setExit('saved');
}
