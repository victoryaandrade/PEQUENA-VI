import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { ActivityIndicator, Alert, AppState, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useLocalSearchParams, usePreventRemove, useRouter } from 'expo-router';
import { EditorKeyboardAvoidingView, RichText, useEditorBridge } from '@10play/tentap-editor';
import { z } from 'zod';
import { useWorkspace } from '@/features/workspace/WorkspaceProvider';
import { DurableWriter } from '@/core/database/DurableWriter';
import { registerWriteQueue } from '@/core/database/WriteQueue';
import { imageDataUri, pickImage } from '@/core/storage/files';
import { Button, EmptyState, Field, IconButton, Screen, Text } from '@/shared/components/ui';
import { Feedback, PickerField } from '@/shared/components/forms';
import { useAction } from '@/shared/hooks/useAction';
import { useTheme } from '@/shared/theme/ThemeProvider';
import type { Chapter } from '@/shared/types/studio';
import { countWords } from '@/shared/utils/text';
import { imageIds, plainText, sanitizeHtml } from './html';

const draftSchema = z.object({
  title: z.string().max(160),
  html: z.string(),
  notes: z.string().max(100000),
});
type ChapterContent = z.infer<typeof draftSchema>;

export function ChapterScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const workspace = useWorkspace();
  const repository = workspace.repository;
  const chapter = workspace.chapters?.find((item) => item.id === id);
  const [content, setContent] = useState<{
    id: string;
    html: string;
    revision: number;
    chapter: Chapter;
    baseVersion: number;
    draft?: ChapterContent;
  }>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const revision = useRef(0);
  useFocusEffect(
    useCallback(() => {
      let active = true;
      async function prepare() {
        const snapshot = await repository.load();
        const initialChapter = snapshot.chapters.find((item) => item.id === id);
        if (!initialChapter) return;
        let html = initialChapter.html;
        const draft = snapshot.drafts.find((item) => item.id === `chapter:${id}`);
        let recoveredDraft: ChapterContent | undefined;
        if (draft) {
          try {
            recoveredDraft = draftSchema.parse(draft.data);
            html = recoveredDraft.html;
          } catch {
            /* Preservar o capítulo válido. */
          }
        }
        for (const imageId of imageIds(html)) {
          const file = snapshot.files.find((item) => item.id === imageId);
          if (!file) throw new Error('Imagem indisponível.');
          html = html.replaceAll(`asset:${imageId}`, await imageDataUri(repository.ownerId, file));
        }
        if (active) {
          setContent({
            id,
            html,
            revision: ++revision.current,
            chapter: initialChapter,
            baseVersion: draft?.baseVersion ?? snapshot.remoteVersions[`chapters:${id}`] ?? 0,
            draft: recoveredDraft,
          });
          setFailed(false);
        }
      }
      void prepare().catch(() => {
        if (active) setFailed(true);
      });
      return () => {
        active = false;
      };
      // Uma nova tentativa precisa preparar novamente o mesmo capítulo.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [id, attempt, repository]),
  );
  if (!chapter)
    return (
      <Screen>
        <EmptyState
          icon="file-text"
          title="Capítulo não encontrado"
          description="Volte aos capítulos do livro para escolher outro texto."
        />
      </Screen>
    );
  if (failed)
    return (
      <Screen>
        <Text accessibilityRole="alert">
          Não foi possível abrir o capítulo ou suas imagens. O texto original foi preservado.
        </Text>
        <Button label="Tentar novamente" onPress={() => setAttempt((value) => value + 1)} />
      </Screen>
    );
  if (!content || content.id !== id)
    return (
      <Screen>
        <ActivityIndicator accessibilityLabel="Abrindo capítulo" />
      </Screen>
    );
  return (
    <ChapterEditor
      key={`${id}:${content.revision}`}
      chapter={content.chapter}
      initialHtml={content.html}
      recoveredDraft={content.draft}
      initialVersion={content.baseVersion}
    />
  );
}

function ChapterEditor({
  chapter,
  initialHtml,
  recoveredDraft,
  initialVersion,
}: {
  chapter: Chapter;
  initialHtml: string;
  recoveredDraft?: ChapterContent;
  initialVersion: number;
}) {
  const workspace = useWorkspace();
  const repository = workspace.repository;
  const router = useRouter();
  const { colors } = useTheme();
  const draftId = `chapter:${chapter.id}`;
  const baseVersion = useRef(initialVersion);
  useEffect(
    () =>
      repository.onAcknowledged((kind, id, version) => {
        if (kind === 'chapters' && id === chapter.id)
          baseVersion.current = Math.max(baseVersion.current, version);
      }),
    [repository, chapter.id],
  );
  const initial = useMemo(() => {
    try {
      return recoveredDraft
        ? draftSchema.parse(recoveredDraft)
        : { title: chapter.title, html: chapter.html, notes: chapter.notes };
    } catch {
      return { title: chapter.title, html: chapter.html, notes: chapter.notes };
    }
    // Conteúdo inicial imutável nesta sessão do editor.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chapter.id]);
  const [data, setData] = useState<ChapterContent>(initial);
  const latest = useRef(data);
  const [focus, setFocus] = useState(false);
  const initialAlignment =
    /text-align:(left|center|right|justify)/.exec(initialHtml)?.[1] ?? 'left';
  const [alignment, setAlignment] = useState(initialAlignment);
  const alignmentRef = useRef(initialAlignment);
  const [bridgePending, setBridgePending] = useState(false);
  const [bridgeError, setBridgeError] = useState('');
  const sequence = useRef(0);
  const action = useAction();
  // O construtor apenas registra o callback; ele lê a ref após submit(), fora do render.
  /* eslint-disable react-hooks/refs -- O callback é registrado, não executado pelo construtor. */
  const writer = useMemo(
    () =>
      new DurableWriter<ChapterContent>(async (value) => {
        await repository.saveDraft({
          id: draftId,
          route: `/capitulo/${chapter.id}`,
          data: value,
          updatedAt: new Date().toISOString(),
          baseVersion: baseVersion.current,
        });
        if (!value.title.trim()) throw new Error('Título necessário.');
        const html = sanitizeHtml(value.html);
        await repository.saveChapter(
          {
            ...chapter,
            title: value.title.trim(),
            html,
            text: plainText(html),
            notes: value.notes,
            updatedAt: new Date().toISOString(),
          },
          'autosave',
          draftId,
        );
      }),
    [repository, chapter, draftId],
  );
  const state = useSyncExternalStore(writer.subscribe, writer.getSnapshot);
  /* eslint-enable react-hooks/refs */
  function update(patch: Partial<ChapterContent>) {
    latest.current = { ...latest.current, ...patch };
    setData(latest.current);
    void writer.submit(latest.current).catch(() => undefined);
  }
  const editor = useEditorBridge({
    initialContent: initialHtml,
    scrollBottomOffset: 64,
    rpcTimeoutMs: 8000,
    onChange: () => {
      void capture().catch(() => undefined);
    },
  });
  useEffect(() => {
    editor.injectCSS(
      `body{color:${colors.text};background:${colors.surface};font-family:Georgia,serif;font-size:${workspace.preferences.editorFontSize}px;line-height:${workspace.preferences.editorLineHeight}}p,h1,h2,h3,h4{text-align:${alignment}}`,
      'pequena-vi-theme',
    );
  }, [
    editor,
    colors.text,
    colors.surface,
    workspace.preferences.editorFontSize,
    workspace.preferences.editorLineHeight,
    alignment,
  ]);
  async function capture(): Promise<void> {
    const current = ++sequence.current;
    setBridgePending(true);
    try {
      const html = sanitizeHtml(await editor.getHTML()).replace(
        /<(p|h[1-4])(?: style="[^"]*")?>/g,
        `<$1 style="text-align:${alignmentRef.current}">`,
      );
      if (current === sequence.current) {
        update({ html });
        setBridgeError('');
      }
    } catch (error) {
      if (current === sequence.current)
        setBridgeError(
          'Não foi possível ler o texto do editor. Mantenha esta tela aberta e tente salvar novamente.',
        );
      throw error;
    } finally {
      if (current === sequence.current) setBridgePending(false);
    }
  }
  async function flush() {
    editor.setEditable(false);
    try {
      let expected: number;
      do {
        expected = sequence.current + 1;
        await capture();
      } while (sequence.current !== expected);
      await writer.flush();
    } finally {
      editor.setEditable(true);
    }
  }
  useEffect(() => registerWriteQueue({ flush }), [editor, writer]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (next) => {
      if (next !== 'active') void flush().catch(() => undefined);
    });
    return () => {
      subscription.remove();
      void writer.flush().catch(() => undefined);
    };
  }, [editor, writer]); // eslint-disable-line react-hooks/exhaustive-deps
  usePreventRemove(state.pending || bridgePending || !!bridgeError, ({ repeat }) => {
    Alert.alert(
      'Seu texto está sendo guardado',
      'Aguarde a confirmação antes de sair deste capítulo.',
      [
        { text: 'Continuar escrevendo', style: 'cancel' },
        {
          text: 'Salvar e sair',
          onPress: () => {
            void action.run(async () => {
              await flush();
              await workspace.refresh();
              repeat();
            }, 'Capítulo salvo.');
          },
        },
      ],
    );
  });
  return (
    <SafeAreaView
      edges={['left', 'right', 'bottom']}
      style={{ flex: 1, backgroundColor: colors.background }}
    >
      <EditorKeyboardAvoidingView style={{ flex: 1 }}>
        <View style={{ paddingHorizontal: 16, paddingVertical: 8, gap: 8 }}>
          {!focus && (
            <Field
              label="Título do capítulo"
              value={data.title}
              maxLength={160}
              editable={!action.busy}
              onChangeText={(title) => update({ title })}
              error={
                !data.title.trim()
                  ? 'Dê um título ao capítulo. O texto permanece no rascunho.'
                  : undefined
              }
            />
          )}
          <View
            style={{
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <Text muted variant="small" style={{ flex: 1 }} accessibilityLiveRegion="polite">
              {bridgeError ||
                (state.failed
                  ? 'Falha ao salvar. Seu rascunho será tentado novamente.'
                  : state.pending || bridgePending
                    ? 'Salvando…'
                    : state.savedAt
                      ? 'Salvo neste dispositivo.'
                      : 'Salvamento automático ativo.')}
            </Text>
            <IconButton
              label={focus ? 'Sair da concentração' : 'Modo de concentração'}
              icon={focus ? 'minimize-2' : 'maximize-2'}
              onPress={() => setFocus(!focus)}
            />
          </View>
          <Feedback {...action} />
          {bridgeError || state.failed ? (
            <Button
              label="Tentar salvar novamente"
              loading={action.busy}
              onPress={() => {
                void action.run(flush, 'Capítulo salvo.');
              }}
            />
          ) : null}
          {!focus && (
            <ScrollView
              horizontal
              contentContainerStyle={{ gap: 8 }}
              keyboardShouldPersistTaps="handled"
            >
              <Button
                label="Salvar capítulo"
                variant="secondary"
                loading={action.busy}
                onPress={() => {
                  void action.run(async () => {
                    await flush();
                    await workspace.refresh();
                  }, 'Capítulo salvo.');
                }}
              />
              <Button
                label="Histórico"
                variant="secondary"
                disabled={action.busy}
                onPress={() => {
                  void action.run(async () => {
                    await flush();
                    await workspace.refresh();
                    router.push({
                      pathname: '/historico/[kind]/[id]',
                      params: { kind: 'chapters', id: chapter.id },
                    });
                  });
                }}
              />
              <Button
                label="Inserir imagem"
                variant="secondary"
                loading={action.busy}
                onPress={() => {
                  void action.run(async () => {
                    const file = await pickImage(repository.ownerId);
                    if (!file) return;
                    await workspace.saveFile(file);
                    const uri = await imageDataUri(repository.ownerId, file);
                    editor.insertContent(`<img src="${uri}" alt="pv:${file.id}">`);
                  }, 'Imagem inserida.');
                }}
              />
            </ScrollView>
          )}
        </View>
        <RichText
          editor={editor}
          originWhitelist={['about:blank']}
          onShouldStartLoadWithRequest={(request) => request.url === 'about:blank'}
          style={{ flex: 1, backgroundColor: colors.surface }}
        />
        {!focus && (
          <View style={{ padding: 12, gap: 8 }}>
            <Text muted variant="small">
              {countWords(plainText(data.html))} palavras · {plainText(data.html).length} caracteres
            </Text>
            <PickerField
              label="Alinhamento do capítulo"
              value={alignment}
              disabled={action.busy}
              options={[
                { value: 'left', label: 'À esquerda' },
                { value: 'center', label: 'Centralizado' },
                { value: 'right', label: 'À direita' },
                { value: 'justify', label: 'Justificado' },
              ]}
              onChange={(value) => {
                if (!['left', 'center', 'right', 'justify'].includes(value)) return;
                alignmentRef.current = value;
                setAlignment(value);
                void action.run(capture);
              }}
            />
          </View>
        )}
        <View style={{ borderTopWidth: 1, borderTopColor: colors.border }}>
          <ScrollView
            horizontal
            keyboardShouldPersistTaps="always"
            contentContainerStyle={{ paddingHorizontal: 8, gap: 4 }}
          >
            {[
              { label: 'Negrito', icon: 'bold' as const, command: () => editor.toggleBold() },
              { label: 'Itálico', icon: 'italic' as const, command: () => editor.toggleItalic() },
              {
                label: 'Sublinhado',
                icon: 'underline' as const,
                command: () => editor.toggleUnderline(),
              },
              { label: 'Título', icon: 'type' as const, command: () => editor.toggleHeading(1) },
              { label: 'Subtítulo', icon: 'type' as const, command: () => editor.toggleHeading(2) },
              {
                label: 'Lista com marcadores',
                icon: 'list' as const,
                command: () => editor.toggleBulletList(),
              },
              {
                label: 'Lista numerada',
                icon: 'hash' as const,
                command: () => editor.toggleOrderedList(),
              },
              {
                label: 'Citação',
                icon: 'message-square' as const,
                command: () => editor.toggleBlockquote(),
              },
              { label: 'Desfazer', icon: 'corner-up-left' as const, command: () => editor.undo() },
              { label: 'Refazer', icon: 'corner-up-right' as const, command: () => editor.redo() },
            ].map((item) => (
              <IconButton
                key={item.label}
                label={item.label}
                icon={item.icon}
                disabled={action.busy}
                onPress={() => {
                  editor.focus();
                  item.command();
                }}
              />
            ))}
          </ScrollView>
        </View>
      </EditorKeyboardAvoidingView>
    </SafeAreaView>
  );
}
