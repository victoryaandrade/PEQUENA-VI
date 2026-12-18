export type ThemeMode = 'system' | 'light' | 'dark';
export type BookColor = 'clay' | 'forest' | 'sand';

export interface Book {
  id: string;
  title: string;
  synopsis: string;
  color: BookColor;
  createdAt: string;
  updatedAt: string;
}

export interface Idea {
  id: string;
  title: string;
  body: string;
  favorite: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Preferences {
  theme: ThemeMode;
  textSize: 'regular' | 'large';
}

export interface WorkspaceSnapshot {
  books: Book[];
  ideas: Idea[];
  preferences: Preferences;
}
