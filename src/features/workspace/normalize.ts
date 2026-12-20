import type { Book, Idea } from '@/shared/types/workspace';
import {
  defaultBookSettings,
  defaultStudioPreferences,
  type StudioBook,
  type StudioIdea,
  type StudioPreferences,
} from '@/shared/types/studio';
export function normalizeBook(book: Book & Partial<StudioBook>): StudioBook {
  return {
    ...book,
    status: book.status ?? 'idea',
    favorite: book.favorite ?? false,
    targetWords: book.targetWords ?? 0,
    deadline: book.deadline ?? '',
    lastOpenedAt: book.lastOpenedAt ?? null,
    settings: { ...defaultBookSettings, ...book.settings },
  };
}
export function normalizeIdea(idea: Idea & Partial<StudioIdea>): StudioIdea {
  return {
    ...idea,
    category: idea.category ?? '',
    tags: idea.tags ?? [],
    bookId: idea.bookId ?? null,
    chapterId: idea.chapterId ?? null,
  };
}
export function normalizePreferences(value: Partial<StudioPreferences>): StudioPreferences {
  return { ...defaultStudioPreferences, ...value };
}
