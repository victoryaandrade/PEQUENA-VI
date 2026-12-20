import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { randomUUID } from 'expo-crypto';
import { StudioRepository, type RawRecord } from './studioRepository';
import { normalizeBook, normalizeIdea, normalizePreferences } from './normalize';
import { registerWriteQueue } from '@/core/database/WriteQueue';
import type { BookInput, IdeaInput } from './schemas';
import type { Book, Idea, Preferences } from '@/shared/types/workspace';
import type {
  Chapter,
  CreativeEntry,
  DocumentVersion,
  Draft,
  EntityKind,
  Recording,
  StoredFile,
  StudioBook,
  StudioIdea,
  StudioPreferences,
  StudioSnapshot,
  SyncConflict,
  WritingSession,
} from '@/shared/types/studio';
import { ideaTitle } from '@/shared/utils/text';

export interface Workspace extends StudioSnapshot {
  repository: StudioRepository;
  loadError: boolean;
  refresh: () => Promise<void>;
  saveBook: (input: BookInput, existing?: Book, draftId?: string) => Promise<void>;
  saveIdea: (input: IdeaInput, existing?: Idea, draftId?: string) => Promise<void>;
  patchBook: (book: Book, patch: Partial<StudioBook>) => Promise<void>;
  patchIdea: (idea: Idea, patch: Partial<StudioIdea>) => Promise<void>;
  favoriteIdea: (idea: Idea) => Promise<void>;
  removeIdea: (id: string) => Promise<void>;
  remove: (kind: EntityKind, id: string) => Promise<void>;
  restore: (kind: EntityKind, id: string) => Promise<void>;
  setPreferences: (preferences: Preferences & Partial<StudioPreferences>) => Promise<void>;
  duplicateBook: (id: string) => Promise<string>;
  duplicateChapter: (id: string) => Promise<string>;
  createChapter: (bookId: string, title: string) => Promise<string>;
  saveChapter: (chapter: Chapter) => Promise<void>;
  reorderChapters: (bookId: string, ids: string[]) => Promise<void>;
  convertIdea: (idea: Idea, bookId: string) => Promise<string>;
  saveEntry: (entry: CreativeEntry) => Promise<void>;
  saveRecording: (recording: Recording) => Promise<void>;
  saveFile: (file: StoredFile) => Promise<void>;
  saveSession: (session: WritingSession) => Promise<void>;
  saveDraft: (draft: Draft) => Promise<void>;
  clearDraft: (id: string) => Promise<void>;
  markBookOpened: (id: string) => Promise<void>;
  restoreVersion: (version: DocumentVersion) => Promise<void>;
  resolveConflict: (
    conflict: SyncConflict,
    choice: 'local' | 'remote',
    merged?: RawRecord,
  ) => Promise<void>;
}
const Context = createContext<Workspace | null>(null);

export function WorkspaceProvider({
  children,
  ownerId,
}: {
  children: ReactNode;
  ownerId?: string;
}) {
  const db = useSQLiteContext();
  const repository = useMemo(
    () => new StudioRepository(db, { createId: randomUUID, ownerId }),
    [db, ownerId],
  );
  const [snapshot, setSnapshot] = useState<StudioSnapshot>();
  const [loadError, setLoadError] = useState(false);
  const refresh = useCallback(
    () =>
      repository.load().then((next) => {
        setSnapshot(next);
        setLoadError(false);
      }),
    [repository],
  );
  useEffect(() => {
    void repository.load().then(setSnapshot, () => setLoadError(true));
  }, [repository]);
  useEffect(() => registerWriteQueue(repository.queue), [repository]);

  async function mutate<T>(action: () => Promise<T>): Promise<T> {
    const result = await action();
    // Não confundir falha de leitura após o commit com falha de gravação.
    await refresh().catch(() => setLoadError(true));
    return result;
  }
  const value: Workspace | null = snapshot
    ? {
        ...snapshot,
        repository,
        refresh,
        loadError,
        async saveBook(input, existing, draftId) {
          const now = new Date().toISOString();
          const base = existing
            ? (snapshot.books.find((item) => item.id === existing.id) ?? existing)
            : undefined;
          await mutate(() =>
            repository.saveBook(
              normalizeBook({
                ...base,
                ...input,
                id: base?.id ?? randomUUID(),
                createdAt: base?.createdAt ?? now,
                updatedAt: now,
              }),
              draftId,
            ),
          );
        },
        async saveIdea(input, existing, draftId) {
          const now = new Date().toISOString();
          const base = existing
            ? (snapshot.ideas.find((item) => item.id === existing.id) ?? existing)
            : undefined;
          await mutate(() =>
            repository.saveIdea(
              normalizeIdea({
                ...base,
                ...input,
                title: ideaTitle(input.title, input.body),
                id: base?.id ?? randomUUID(),
                favorite: base?.favorite ?? false,
                createdAt: base?.createdAt ?? now,
                updatedAt: now,
              }),
              draftId,
            ),
          );
        },
        patchBook: (book, patch) =>
          mutate(() =>
            repository.saveBook({
              ...normalizeBook(snapshot.books.find((item) => item.id === book.id) ?? book),
              ...patch,
              updatedAt: new Date().toISOString(),
            }),
          ),
        patchIdea: (idea, patch) =>
          mutate(() =>
            repository.saveIdea({
              ...normalizeIdea(snapshot.ideas.find((item) => item.id === idea.id) ?? idea),
              ...patch,
              updatedAt: new Date().toISOString(),
            }),
          ),
        favoriteIdea: (idea) =>
          mutate(() =>
            repository.saveIdea({
              ...normalizeIdea(snapshot.ideas.find((item) => item.id === idea.id) ?? idea),
              favorite: !idea.favorite,
              updatedAt: new Date().toISOString(),
            }),
          ),
        removeIdea: (id) => mutate(() => repository.remove('ideas', id)),
        remove: (kind, id) => mutate(() => repository.remove(kind, id)),
        restore: (kind, id) => mutate(() => repository.restore(kind, id)),
        setPreferences: (preferences) =>
          mutate(() =>
            repository.savePreferences(
              normalizePreferences({ ...snapshot.preferences, ...preferences }),
            ),
          ),
        duplicateBook: (id) => mutate(() => repository.duplicateBook(id)),
        duplicateChapter: (id) => mutate(() => repository.duplicateChapter(id)),
        async createChapter(bookId, title) {
          const now = new Date().toISOString();
          const chapter: Chapter = {
            id: randomUUID(),
            bookId,
            title: title.trim(),
            html: '<p></p>',
            text: '',
            notes: '',
            cursor: 0,
            status: 'not_started',
            position: 0,
            createdAt: now,
            updatedAt: now,
          };
          await mutate(() => repository.saveChapter(chapter, 'create'));
          return chapter.id;
        },
        saveChapter: (chapter) =>
          mutate(() => repository.saveChapter({ ...chapter, updatedAt: new Date().toISOString() })),
        reorderChapters: (bookId, ids) => mutate(() => repository.reorderChapters(bookId, ids)),
        async convertIdea(idea, bookId) {
          const now = new Date().toISOString();
          const html =
            '<p>' +
            idea.body
              .replace(/&/g, '&amp;')
              .replace(/</g, '&lt;')
              .replace(/>/g, '&gt;')
              .replace(/\n/g, '<br>') +
            '</p>';
          const chapter: Chapter = {
            id: randomUUID(),
            bookId,
            title: idea.title,
            html,
            text: idea.body,
            position:
              Math.max(
                -1,
                ...snapshot.chapters
                  .filter((row) => row.bookId === bookId)
                  .map((row) => row.position),
              ) + 1,
            status: 'writing',
            notes: '',
            cursor: 0,
            createdAt: now,
            updatedAt: now,
          };
          await mutate(() => repository.convertIdea(idea.id, chapter));
          return chapter.id;
        },
        saveEntry: (entry) => mutate(() => repository.saveEntry(entry)),
        saveRecording: (recording) => mutate(() => repository.saveRecording(recording)),
        saveFile: (file) => mutate(() => repository.saveFile(file)),
        saveSession: (session) => mutate(() => repository.saveSession(session)),
        saveDraft: (draft) => mutate(() => repository.saveDraft(draft)),
        clearDraft: (id) => mutate(() => repository.clearDraft(id)),
        markBookOpened: (id) => mutate(() => repository.markBookOpened(id)),
        restoreVersion: (version) => mutate(() => repository.restoreVersion(version)),
        resolveConflict: (conflict, choice, merged) =>
          mutate(() => repository.resolveConflict(conflict, choice, merged)),
      }
    : null;

  if (!value)
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: '#F7F3ED',
          padding: 32,
          gap: 20,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {loadError ? (
          <>
            <Text accessibilityRole="header" style={{ fontSize: 22, color: '#493630' }}>
              Seu espaço não abriu
            </Text>
            <Text style={{ color: '#493630', textAlign: 'center' }}>
              Seus arquivos foram preservados. Tente abrir novamente.
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setLoadError(false);
                void refresh().catch(() => setLoadError(true));
              }}
              style={{ padding: 20 }}
            >
              <Text style={{ color: '#493630' }}>Tentar novamente</Text>
            </Pressable>
          </>
        ) : (
          <ActivityIndicator accessibilityLabel="Abrindo seu espaço de escrita" color="#493630" />
        )}
      </View>
    );
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export function useWorkspace(): Workspace {
  const value = useContext(Context);
  if (!value) throw new Error('WorkspaceProvider ausente.');
  return value;
}
