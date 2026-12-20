import { Asset } from 'expo-asset';
import { File } from 'expo-file-system';
import { Buffer } from 'buffer';
import { randomUUID } from 'expo-crypto';
import { ownedFile } from '@/core/storage/files';
import { imageIds, sanitizeHtml } from '@/features/editor/html';
import { UserFacingError } from '@/core/errors';
import type { StoredFile } from '@/shared/types/studio';
import type { BookDocument, ExportResources } from './document';

const fonts = {
  lora: {
    regular: require('@expo-google-fonts/lora/400Regular/Lora_400Regular.ttf'),
    bold: require('@expo-google-fonts/lora/700Bold/Lora_700Bold.ttf'),
    italic: require('@expo-google-fonts/lora/400Regular_Italic/Lora_400Regular_Italic.ttf'),
    boldItalic: require('@expo-google-fonts/lora/700Bold_Italic/Lora_700Bold_Italic.ttf'),
  },
  sans: {
    regular: require('@expo-google-fonts/dm-sans/400Regular/DMSans_400Regular.ttf'),
    bold: require('@expo-google-fonts/dm-sans/700Bold/DMSans_700Bold.ttf'),
    italic: require('@expo-google-fonts/dm-sans/400Regular_Italic/DMSans_400Regular_Italic.ttf'),
    boldItalic: require('@expo-google-fonts/dm-sans/700Bold_Italic/DMSans_700Bold_Italic.ttf'),
  },
};
export async function prepareExport(
  input: BookDocument,
  files: StoredFile[],
  ownerId: string,
): Promise<{ document: BookDocument; resources: ExportResources }> {
  const resources: ExportResources = {
    images: {},
    fonts: {
      regular: new Uint8Array(),
      bold: new Uint8Array(),
      italic: new Uint8Array(),
      boldItalic: new Uint8Array(),
    },
  };
  const chapters = input.chapters.map((chapter) => ({
    ...chapter,
    html: sanitizeHtml(chapter.html).replace(
      /src="data:image\/(png|jpeg);base64,([A-Za-z0-9+/=]+)"/g,
      (_, format: string, bytes: string) => {
        const id = randomUUID();
        resources.images[id] = {
          mime: `image/${format}` as 'image/png' | 'image/jpeg',
          bytes: new Uint8Array(Buffer.from(bytes, 'base64')),
        };
        return `src="asset:${id}"`;
      },
    ),
  }));
  const document = { ...input, chapters };
  const ids = new Set(chapters.flatMap((chapter) => imageIds(chapter.html)));
  if (input.book.settings.coverFileId) ids.add(input.book.settings.coverFileId);
  for (const id of ids) {
    if (resources.images[id]) continue;
    const file = files.find((item) => item.id === id);
    if (!file?.localUri || !['image/jpeg', 'image/png'].includes(file.mime))
      throw new UserFacingError(
        'Uma imagem do livro não está disponível neste dispositivo. Recupere-a antes de exportar.',
      );
    const local = ownedFile(ownerId, file.localUri);
    if (!local.exists)
      throw new UserFacingError('Uma imagem do livro precisa ser recuperada antes da exportação.');
    resources.images[id] = {
      mime: file.mime as 'image/png' | 'image/jpeg',
      bytes: await local.bytes(),
    };
  }
  for (const key of Object.keys(resources.fonts) as (keyof ExportResources['fonts'])[]) {
    const asset = Asset.fromModule(fonts[input.book.settings.font][key]);
    await asset.downloadAsync();
    if (!asset.localUri)
      throw new UserFacingError('Não foi possível abrir as fontes do livro. Tente novamente.');
    resources.fonts[key] = await new File(asset.localUri).bytes();
  }
  return { document, resources };
}
