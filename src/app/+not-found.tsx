import { useRouter } from 'expo-router';
import { Button, EmptyState, Screen } from '@/shared/components/ui';
export default function NotFound() {
  const router = useRouter();
  return (
    <Screen>
      <EmptyState
        icon="compass"
        title="Vamos voltar à escrita"
        description="Esta página não está disponível."
      >
        <Button label="Ir para o início" onPress={() => router.replace('/')} />
      </EmptyState>
    </Screen>
  );
}
