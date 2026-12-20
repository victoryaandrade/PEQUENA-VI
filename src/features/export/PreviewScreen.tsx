import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { WebView } from 'react-native-webview';
import { Buffer } from 'buffer';
import { useWorkspace } from '@/features/workspace/WorkspaceProvider';
import { Button, EmptyState, Header, Screen, Text } from '@/shared/components/ui';
import { Feedback } from '@/shared/components/forms';
import { useAction } from '@/shared/hooks/useAction';
import { createExport, shareFile } from '@/core/storage/files';
import { userMessage } from '@/core/errors';
import { escapeHtml, sanitizeHtml } from '@/features/editor/html';
import { exportText } from './document';
import { prepareExport } from './resources';

const mime = {
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  epub: 'application/epub+zip',
  txt: 'text/plain',
};
export function PreviewScreen() {
  const { bookId } = useLocalSearchParams<{ bookId: string }>();
  const workspace = useWorkspace();
  const book = workspace.books.find((item) => item.id === bookId);
  const chapters = workspace.chapters.filter((item) => item.bookId === bookId);
  const [html, setHtml] = useState('');
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [savedFile, setSavedFile] = useState<{ uri: string; type: string; name: string }>();
  const action = useAction();
  useEffect(() => {
    if (!book) return;
    let active = true;
    const selectedBook = book;
    async function load() {
      const { document, resources } = await prepareExport(
        { book: selectedBook, chapters },
        workspace.files,
        workspace.repository.ownerId,
      );
      const imageSource = (id: string) => {
        const asset = resources.images[id]!;
        return `data:${asset.mime};base64,${Buffer.from(asset.bytes).toString('base64')}`;
      };
      const settings = selectedBook.settings;
      const font = Buffer.from(resources.fonts.regular).toString('base64');
      const body = `${settings.coverFileId ? `<img src="${imageSource(settings.coverFileId)}" alt="Capa"/>` : ''}<h1>${escapeHtml(settings.coverTitle || selectedBook.title)}</h1><p>${escapeHtml(settings.subtitle)}</p><p>${escapeHtml(settings.author)}</p>${settings.dedication ? `<h2>Dedicatória</h2><p>${escapeHtml(settings.dedication).replace(/\n/g, '<br>')}</p>` : ''}${document.chapters.map((chapter) => `<section><h2>${escapeHtml(chapter.title)}</h2>${sanitizeHtml(chapter.html).replace(/asset:([0-9a-f-]{36})/gi, (_, id: string) => imageSource(id))}</section>`).join('')}${settings.acknowledgments ? `<h2>Agradecimentos</h2><p>${escapeHtml(settings.acknowledgments).replace(/\n/g, '<br>')}</p>` : ''}`;
      const value = `<!doctype html><html lang="pt-BR"><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>@font-face{font-family:Book;src:url(data:font/ttf;base64,${font})}body{font-family:Book,serif;font-size:${settings.fontSize}pt;line-height:${settings.lineHeight};color:${settings.textColor};background:${settings.backgroundColor};padding:${Math.min(48, settings.margin / 2)}px;margin:0;overflow-wrap:anywhere}img{max-width:100%;height:auto}section{margin-top:2em}a{color:inherit}</style></head><body>${body}</body></html>`;
      if (active) {
        setHtml(value);
        setError('');
      }
    }
    void load().catch((failure: unknown) => {
      if (active)
        setError(userMessage(failure, 'Não foi possível preparar a prévia. Tente novamente.'));
    });
    return () => {
      active = false;
    };
    // Atualizações do livro e capítulos invalidam a prévia.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [book, workspace.chapters, workspace.files, workspace.repository, retry]);
  if (!book)
    return (
      <Screen>
        <EmptyState
          icon="book"
          title="Livro não encontrado"
          description="Escolha um livro na biblioteca."
        />
      </Screen>
    );
  async function generate(format: keyof typeof mime) {
    const currentBook = book!;
    if (format === 'txt') {
      const file = createExport(
        workspace.repository.ownerId,
        currentBook.title,
        format,
        exportText({ book: currentBook, chapters }),
      );
      setSavedFile({ uri: file.uri, type: mime[format], name: file.name });
      return;
    }
    const { document, resources } = await prepareExport(
      { book: currentBook, chapters },
      workspace.files,
      workspace.repository.ownerId,
    );
    const { exportDocx, exportEpub, exportPdf } = await import('./generate');
    const data =
      format === 'pdf'
        ? await exportPdf(document, resources)
        : format === 'docx'
          ? await exportDocx(document, resources)
          : exportEpub(document, resources);
    const file = createExport(workspace.repository.ownerId, currentBook.title, format, data);
    setSavedFile({ uri: file.uri, type: mime[format], name: file.name });
  }
  return (
    <Screen topInset={false} scroll={false}>
      <Header title="Prévia do livro" subtitle={book.title} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {(['pdf', 'docx', 'epub', 'txt'] as const).map((format) => (
          <Button
            key={format}
            label={`Exportar ${format.toUpperCase()}`}
            disabled={action.busy}
            variant="secondary"
            onPress={() => {
              void action.run(
                () => generate(format),
                'Arquivo criado neste dispositivo. Use Compartilhar para salvá-lo em outra pasta ou aplicativo.',
              );
            }}
          />
        ))}
      </View>
      <Feedback {...action} />
      {savedFile && (
        <View style={{ gap: 8 }}>
          <Text variant="small">{savedFile.name}</Text>
          <Button
            label="Compartilhar arquivo"
            icon="share"
            loading={action.busy}
            onPress={() => {
              void action.run(
                () => shareFile(savedFile.uri, savedFile.type),
                'Arquivo disponível para compartilhar.',
              );
            }}
          />
        </View>
      )}
      {error ? (
        <>
          <Text accessibilityRole="alert">{error}</Text>
          <Button
            label="Tentar carregar prévia"
            onPress={() => {
              setError('');
              setHtml('');
              setRetry((value) => value + 1);
            }}
          />
        </>
      ) : html ? (
        <WebView
          style={{ flex: 1, minHeight: 180 }}
          source={{ html }}
          javaScriptEnabled={false}
          originWhitelist={['about:blank']}
          onShouldStartLoadWithRequest={(request) => request.url === 'about:blank'}
        />
      ) : (
        <ActivityIndicator accessibilityLabel="Preparando prévia" />
      )}
    </Screen>
  );
}
