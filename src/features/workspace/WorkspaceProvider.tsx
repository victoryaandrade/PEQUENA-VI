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
import { WorkspaceRepository } from './repository';
import type { BookInput, IdeaInput } from './schemas';
import type { Book, Idea, Preferences, WorkspaceSnapshot } from '@/shared/types/workspace';
import { ideaTitle } from '@/shared/utils/text';

interface Workspace extends WorkspaceSnapshot {
  saveBook: (input: BookInput, existing?: Book) => Promise<void>;
  saveIdea: (input: IdeaInput, existing?: Idea) => Promise<void>;
  favoriteIdea: (idea: Idea) => Promise<void>;
  removeIdea: (id: string) => Promise<void>;
  setPreferences: (preferences: Preferences) => Promise<void>;
}
const Context = createContext<Workspace | null>(null);

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const db = useSQLiteContext();
  const repository = useMemo(() => new WorkspaceRepository(db), [db]);
  const [snapshot, setSnapshot] = useState<WorkspaceSnapshot>();
  const [failed, setFailed] = useState(false);
  const load = useCallback(
    () => repository.load().then(setSnapshot, () => setFailed(true)),
    [repository],
  );
  useEffect(() => {
    void load();
  }, [load]);

  // Persistir primeiro: um erro de escrita nunca é anunciado como salvamento concluído.
  const value: Workspace | null = snapshot
    ? {
        ...snapshot,
        async saveBook(input, existing) {
          const now = new Date().toISOString();
          const book: Book = {
            ...input,
            id: existing?.id ?? randomUUID(),
            createdAt: existing?.createdAt ?? now,
            updatedAt: now,
          };
          await repository.saveBook(book);
          setSnapshot(
            (current) =>
              current && {
                ...current,
                books: [book, ...current.books.filter((item) => item.id !== book.id)],
              },
          );
        },
        async saveIdea(input, existing) {
          const now = new Date().toISOString();
          const idea: Idea = {
            ...input,
            title: ideaTitle(input.title, input.body),
            id: existing?.id ?? randomUUID(),
            favorite: existing?.favorite ?? false,
            createdAt: existing?.createdAt ?? now,
            updatedAt: now,
          };
          await repository.saveIdea(idea);
          setSnapshot(
            (current) =>
              current && {
                ...current,
                ideas: [idea, ...current.ideas.filter((item) => item.id !== idea.id)],
              },
          );
        },
        async favoriteIdea(idea) {
          const updated = {
            ...idea,
            favorite: !idea.favorite,
            updatedAt: new Date().toISOString(),
          };
          await repository.saveIdea(updated);
          setSnapshot(
            (current) =>
              current && {
                ...current,
                ideas: current.ideas.map((item) => (item.id === idea.id ? updated : item)),
              },
          );
        },
        async removeIdea(id) {
          await repository.removeIdea(id);
          setSnapshot(
            (current) =>
              current && { ...current, ideas: current.ideas.filter((item) => item.id !== id) },
          );
        },
        async setPreferences(preferences) {
          await repository.savePreferences(preferences);
          setSnapshot((current) => current && { ...current, preferences });
        },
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
        {failed ? (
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
                setFailed(false);
                void load();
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
