import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { DurableWriter } from '@/core/database/DurableWriter';
import { registerWriteQueue } from '@/core/database/WriteQueue';
import { useWorkspace } from '@/features/workspace/WorkspaceProvider';

export function usePersistentDraft<T extends Record<string, unknown>>(
  id: string,
  route: string,
  defaults: T,
  parse: (value: unknown) => T,
) {
  const { repository, drafts, remoteVersions } = useWorkspace();
  const baseVersion = useMemo(() => {
    const [prefix, entityId] = id.split(':');
    const kinds: Record<string, string> = {
      book: 'books',
      idea: 'ideas',
      chapter: 'chapters',
      entry: 'entries',
      recording: 'recordings',
      'book-settings': 'books',
      settings: 'settings',
    };
    return (prefix && entityId ? remoteVersions?.[`${kinds[prefix]}:${entityId}`] : 0) ?? 0;
    // Versão em que o formulário foi aberto, não a de uma atualização remota posterior.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);
  const recovered = drafts?.find((draft) => draft.id === id);
  const initial = useMemo(() => {
    if (!recovered) return defaults;
    try {
      return parse(recovered.data);
    } catch {
      return defaults;
    }
    // Valores iniciais são imutáveis durante a edição. A troca de conta remonta o provedor.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);
  const writer = useMemo(
    () =>
      new DurableWriter<T>(async (data) => {
        await repository.saveDraft({
          id,
          route,
          data: { ...data },
          updatedAt: new Date().toISOString(),
          baseVersion,
        });
      }),
    [repository, id, route, baseVersion],
  );
  const state = useSyncExternalStore(writer.subscribe, writer.getSnapshot);
  useEffect(() => registerWriteQueue(writer), [writer]);
  return {
    initial,
    recovered: !!recovered,
    state,
    writer,
    async clear() {
      await writer.discard();
      await repository.clearDraft(id);
    },
    async commit() {
      await writer.flush();
      await repository.clearDraft(id);
    },
  };
}
