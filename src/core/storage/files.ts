import { Directory, File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import * as Sharing from 'expo-sharing';
import { randomUUID } from 'expo-crypto';
import { LOCAL_OWNER_ID, storageScope } from '@/core/database/scope';
import { UserFacingError } from '@/core/errors';
import type { StoredFile } from '@/shared/types/studio';

const extensions: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'audio/wav': 'wav',
  'text/plain': 'txt',
  'application/pdf': 'pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
  'application/epub+zip': 'epub',
  'application/json': 'json',
};
export function accountDirectory(ownerId: string, child = 'files'): Directory {
  const folder = new Directory(
    Paths.document,
    'pequena-vi',
    storageScope(ownerId === LOCAL_OWNER_ID ? null : ownerId),
    child,
  );
  folder.create({ intermediates: true, idempotent: true });
  return folder;
}
export function ownedFile(ownerId: string, uri: string): File {
  const folder = accountDirectory(ownerId);
  const root = folder.uri.replace(/\/$/, '') + '/';
  const file = new File(uri);
  if (!file.uri.startsWith(root) || file.uri.slice(root.length).includes('/'))
    throw new UserFacingError('Este arquivo não pertence ao espaço aberto.');
  return file;
}
export function ensureSpace(bytes: number): void {
  if (Paths.availableDiskSpace < bytes + 5 * 1024 * 1024)
    throw new UserFacingError(
      'O dispositivo está sem espaço suficiente. Libere espaço e tente novamente.',
    );
}
export async function importFile(
  ownerId: string,
  uri: string,
  mime: string,
  name: string,
  syncEnabled = true,
): Promise<StoredFile> {
  const extension = extensions[mime];
  if (!extension)
    throw new UserFacingError('Use uma imagem JPEG/PNG ou um documento PDF, Word ou texto.');
  const source = new File(uri);
  if (!source.exists || source.size <= 0)
    throw new UserFacingError('O arquivo não está disponível. Selecione-o novamente.');
  const max = mime.startsWith('image/') ? 8 * 1024 * 1024 : 25 * 1024 * 1024;
  if (source.size > max)
    throw new UserFacingError('O arquivo é grande para esta operação. Escolha uma versão menor.');
  ensureSpace(source.size);
  if (mime.startsWith('image/')) {
    const bytes = await source.bytes();
    const png = bytes[0] === 137 && bytes[1] === 80 && bytes[2] === 78 && bytes[3] === 71;
    const jpeg = bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
    if (!(mime === 'image/png' ? png : jpeg))
      throw new UserFacingError('Esta imagem não está em um formato compatível. Use JPEG ou PNG.');
  }
  const id = randomUUID();
  const destination = new File(accountDirectory(ownerId), `${id}.${extension}`);
  source.copy(destination);
  const now = new Date().toISOString();
  return {
    id,
    localUri: destination.uri,
    name: name.trim().slice(0, 160) || `Arquivo.${extension}`,
    mime,
    size: destination.size,
    remotePath: null,
    syncEnabled,
    cloudState: syncEnabled ? 'pending' : 'local',
    createdAt: now,
    updatedAt: now,
  };
}
export async function pickImage(ownerId: string): Promise<StoredFile | null> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    quality: 0.75,
  });
  if (result.canceled || !result.assets[0]) return null;
  const image = result.assets[0];
  return importFile(
    ownerId,
    image.uri,
    image.mimeType ?? (image.uri.toLowerCase().endsWith('.png') ? 'image/png' : 'image/jpeg'),
    image.fileName ?? 'Imagem.jpg',
  );
}
export async function pickDocument(ownerId: string): Promise<StoredFile | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: [
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'text/plain',
      'image/jpeg',
      'image/png',
    ],
    copyToCacheDirectory: true,
  });
  if (result.canceled || !result.assets[0]) return null;
  const document = result.assets[0];
  return importFile(ownerId, document.uri, document.mimeType ?? 'text/plain', document.name);
}
export async function imageDataUri(ownerId: string, file: StoredFile): Promise<string> {
  if (!file.localUri || !file.mime.startsWith('image/'))
    throw new UserFacingError('Baixe a imagem para usá-la sem internet.');
  const local = ownedFile(ownerId, file.localUri);
  if (!local.exists) throw new UserFacingError('A imagem precisa ser baixada novamente.');
  return `data:${file.mime};base64,${await local.base64()}`;
}
export async function shareFile(uri: string, mime: string): Promise<void> {
  if (!(await Sharing.isAvailableAsync()))
    throw new UserFacingError('O compartilhamento não está disponível neste dispositivo.');
  await Sharing.shareAsync(uri, {
    mimeType: mime,
    dialogTitle: 'Compartilhar arquivo do Pequena Vi',
  });
}
export function createExport(
  ownerId: string,
  title: string,
  extension: string,
  data: string | Uint8Array,
): File {
  if (!['pdf', 'docx', 'epub', 'txt', 'json'].includes(extension))
    throw new UserFacingError('Formato de exportação inválido.');
  const safe =
    title
      .replace(/[<>:"/\\|?*\u0000-\u001f]/g, ' ')
      .trim()
      .slice(0, 60) || 'Pequena Vi';
  const file = new File(
    accountDirectory(ownerId, 'exports'),
    `${safe}-${randomUUID()}.${extension}`,
  );
  ensureSpace(typeof data === 'string' ? data.length * 3 : data.byteLength);
  file.create();
  file.write(data);
  return file;
}
