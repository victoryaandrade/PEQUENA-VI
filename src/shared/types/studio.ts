import type { Book, Idea, Preferences } from './workspace';

export type BookStatus = 'idea' | 'planning' | 'writing' | 'review' | 'finished' | 'archived';
export type ChapterStatus = 'not_started' | 'writing' | 'review' | 'finished';
export type EntryKind =
  | 'structure'
  | 'timeline'
  | 'character'
  | 'scene'
  | 'conflict'
  | 'objective'
  | 'research'
  | 'note'
  | 'task';
export type EntityKind =
  | 'books'
  | 'ideas'
  | 'chapters'
  | 'entries'
  | 'recordings'
  | 'files'
  | 'settings'
  | 'writing_sessions';
export type FontChoice = 'lora' | 'sans';

export interface BookSettings {
  author: string;
  subtitle: string;
  genre: string;
  description: string;
  audience: string;
  dedication: string;
  acknowledgments: string;
  coverFileId: string | null;
  font: FontChoice;
  fontSize: number;
  lineHeight: number;
  margin: number;
  textColor: string;
  backgroundColor: string;
  pageNumbers: boolean;
  coverTitle: string;
  coverTextColor: string;
  coverBackgroundColor: string;
}
export interface StudioBook extends Book {
  status: BookStatus;
  favorite: boolean;
  targetWords: number;
  deadline: string;
  lastOpenedAt: string | null;
  settings: BookSettings;
}
export interface StudioIdea extends Idea {
  category: string;
  tags: string[];
  bookId: string | null;
  chapterId: string | null;
}
export interface Chapter {
  id: string;
  bookId: string;
  title: string;
  html: string;
  text: string;
  position: number;
  status: ChapterStatus;
  notes: string;
  cursor: number;
  createdAt: string;
  updatedAt: string;
}
export interface CreativeEntry {
  id: string;
  bookId: string;
  chapterId: string | null;
  kind: EntryKind;
  title: string;
  fields: Record<string, string>;
  position: number;
  completed: boolean;
  createdAt: string;
  updatedAt: string;
}
export interface Recording {
  id: string;
  title: string;
  fileId: string;
  bookId: string | null;
  chapterId: string | null;
  ideaId: string | null;
  duration: number;
  status: 'recording' | 'paused' | 'ready' | 'interrupted';
  transcript: string;
  transcriptionStatus: 'none' | 'processing' | 'done' | 'failed' | 'cancelled';
  createdAt: string;
  updatedAt: string;
}
export interface StoredFile {
  id: string;
  localUri: string | null;
  name: string;
  mime: string;
  size: number;
  remotePath: string | null;
  syncEnabled: boolean;
  cloudState: 'local' | 'pending' | 'uploaded' | 'downloadable' | 'failed';
  createdAt: string;
  updatedAt: string;
}
export interface WritingSession {
  id: string;
  bookId: string;
  chapterId: string;
  day: string;
  wordsAdded: number;
  durationMs: number;
  createdAt: string;
  updatedAt: string;
}
export interface StudioPreferences extends Preferences {
  name: string;
  avatarFileId: string | null;
  dailyGoal: number;
  weeklyGoal: number;
  editorFontSize: number;
  editorLineHeight: number;
  focusMinutes: number;
  reminderEnabled: boolean;
  reminderHour: number;
  reminderMinute: number;
  notificationId: string | null;
  versionRetention: number;
}
export interface Draft {
  id: string;
  route: string;
  data: Record<string, unknown>;
  updatedAt: string;
  baseVersion?: number;
}
export interface DocumentVersion {
  id: string;
  entityType: EntityKind;
  entityId: string;
  payload: string;
  reason: string;
  protected: boolean;
  createdAt: string;
}
export interface TrashItem {
  entityType: EntityKind;
  id: string;
  title: string;
  deletedAt: string;
}
export interface SyncOperation {
  id: string;
  entityType: EntityKind;
  entityId: string;
  payload: string;
  localVersion: number;
  baseVersion: number;
  attempts: number;
  state: 'pending' | 'inflight' | 'retry' | 'conflict';
  nextAttemptAt: string;
}
export interface SyncConflict {
  id: string;
  entityType: EntityKind;
  entityId: string;
  localPayload: string;
  remotePayload: string;
  remoteVersion: number;
  createdAt: string;
  resolvedAt: string | null;
}
export interface StudioSnapshot {
  books: StudioBook[];
  ideas: StudioIdea[];
  preferences: StudioPreferences;
  chapters: Chapter[];
  entries: CreativeEntry[];
  recordings: Recording[];
  files: StoredFile[];
  sessions: WritingSession[];
  drafts: Draft[];
  trash: TrashItem[];
  conflicts: SyncConflict[];
  pendingSync: number;
  remoteVersions: Record<string, number>;
}
export const defaultBookSettings: BookSettings = {
  author: '',
  subtitle: '',
  genre: '',
  description: '',
  audience: '',
  dedication: '',
  acknowledgments: '',
  coverFileId: null,
  font: 'lora',
  fontSize: 12,
  lineHeight: 1.6,
  margin: 48,
  textColor: '#493630',
  backgroundColor: '#FFFCF8',
  pageNumbers: true,
  coverTitle: '',
  coverTextColor: '',
  coverBackgroundColor: '',
};
export const defaultStudioPreferences: StudioPreferences = {
  theme: 'system',
  textSize: 'regular',
  name: '',
  avatarFileId: null,
  dailyGoal: 500,
  weeklyGoal: 2500,
  editorFontSize: 19,
  editorLineHeight: 1.6,
  focusMinutes: 25,
  reminderEnabled: false,
  reminderHour: 19,
  reminderMinute: 0,
  notificationId: null,
  versionRetention: 50,
};
export const bookStatusLabels: Record<BookStatus, string> = {
  idea: 'Ideia',
  planning: 'Planejamento',
  writing: 'Em andamento',
  review: 'Em revisão',
  finished: 'Concluído',
  archived: 'Arquivado',
};
export const chapterStatusLabels: Record<ChapterStatus, string> = {
  not_started: 'Não iniciado',
  writing: 'Em andamento',
  review: 'Em revisão',
  finished: 'Concluído',
};
export const entryKindLabels: Record<EntryKind, string> = {
  structure: 'Estrutura narrativa',
  timeline: 'Linha do tempo',
  character: 'Personagem',
  scene: 'Cenário',
  conflict: 'Conflito',
  objective: 'Objetivo',
  research: 'Pesquisa e referência',
  note: 'Anotação',
  task: 'Tarefa',
};
