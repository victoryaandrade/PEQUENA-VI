import { useState } from 'react';
import { useRouter } from 'expo-router';
import { useWorkspace } from '@/features/workspace/WorkspaceProvider';
import { normalizeIdea } from '@/features/workspace/normalize';
import { Button, Field } from '@/shared/components/ui';
import { Feedback, PickerField, Section } from '@/shared/components/forms';
import { useAction } from '@/shared/hooks/useAction';
import { UserFacingError } from '@/core/errors';
import type { Idea } from '@/shared/types/workspace';

export function IdeaOrganization({ idea }: { idea: Idea }) {
  const workspace = useWorkspace();
  const router = useRouter();
  const initial = normalizeIdea(idea);
  const [category, setCategory] = useState(initial.category);
  const [tags, setTags] = useState(initial.tags.join(', '));
  const [bookId, setBookId] = useState(initial.bookId ?? '');
  const [chapterId, setChapterId] = useState(initial.chapterId ?? '');
  const action = useAction();
  return (
    <Section title="Organizar ideia">
      <Feedback {...action} />
      <Field label="Categoria" value={category} onChangeText={setCategory} maxLength={160} />
      <Field
        label="Etiquetas (separadas por vírgula)"
        value={tags}
        onChangeText={setTags}
        maxLength={1000}
      />
      <PickerField
        label="Livro relacionado"
        value={bookId}
        options={[
          { value: '', label: 'Ideia independente' },
          ...workspace.books.map((book) => ({ value: book.id, label: book.title })),
        ]}
        onChange={(id) => {
          setBookId(id);
          setChapterId('');
        }}
      />
      <PickerField
        label="Capítulo relacionado"
        value={chapterId}
        options={[
          { value: '', label: 'Sem capítulo' },
          ...(workspace.chapters ?? [])
            .filter((chapter) => chapter.bookId === bookId)
            .map((chapter) => ({ value: chapter.id, label: chapter.title })),
        ]}
        onChange={setChapterId}
      />
      <Button
        label="Salvar organização"
        variant="secondary"
        loading={action.busy}
        onPress={() => {
          void action.run(() =>
            workspace.patchIdea(idea, {
              category: category.trim(),
              tags: [
                ...new Set(
                  tags
                    .split(',')
                    .map((tag) => tag.trim())
                    .filter(Boolean),
                ),
              ],
              bookId: bookId || null,
              chapterId: chapterId || null,
            }),
          );
        }}
      />
      {!initial.chapterId && (
        <Button
          label="Transformar ideia em capítulo"
          variant="secondary"
          loading={action.busy}
          onPress={() => {
            void action.run(async () => {
              if (!bookId) throw new UserFacingError('Escolha o livro que receberá o capítulo.');
              const currentIdea = workspace.ideas.find((item) => item.id === idea.id) ?? idea;
              const id = await workspace.convertIdea(currentIdea, bookId);
              router.push({ pathname: '/capitulo/[id]', params: { id } });
            });
          }}
        />
      )}
    </Section>
  );
}
