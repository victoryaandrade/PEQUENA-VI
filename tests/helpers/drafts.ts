import type { Draft } from '@/shared/types/studio';
export function createDraftRepository() {
  const values = new Map<string, Draft>();
  return {
    values,
    saveDraft: jest.fn(async (draft: Draft) => {
      values.set(draft.id, draft);
    }),
    clearDraft: jest.fn(async (id: string) => {
      values.delete(id);
    }),
  };
}
