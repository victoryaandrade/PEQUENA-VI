import { File } from 'expo-file-system';
import { randomUUID } from 'expo-crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { accountDirectory, ownedFile, ensureSpace } from '@/core/storage/files';
import { UserFacingError } from '@/core/errors';
import type { StudioRepository } from '@/features/workspace/studioRepository';
import type { StoredFile } from '@/shared/types/studio';
import { createRemoteTransport, downloadRemoteBytes } from './remoteTransport';

export function createTransport(client: SupabaseClient, repository: StudioRepository) {
  return createRemoteTransport(client, repository, {
    async read(ownerId, uri) {
      const local = ownedFile(ownerId, uri);
      if (!local.exists)
        throw new UserFacingError(
          'Um arquivo não foi encontrado. Recupere-o antes de sincronizar.',
        );
      if (local.size > 25 * 1024 * 1024)
        throw new UserFacingError(
          'O arquivo ultrapassa o limite de envio. A cópia local foi preservada.',
        );
      return local.bytes();
    },
  });
}
export async function downloadPrivateFile(
  client: SupabaseClient,
  repository: StudioRepository,
  file: StoredFile,
): Promise<void> {
  ensureSpace(file.size);
  const { bytes, extension } = await downloadRemoteBytes(client, repository, file);
  const destination = new File(
    accountDirectory(repository.ownerId),
    `${file.id}-download-${randomUUID()}.${extension}`,
  );
  destination.create();
  destination.write(bytes);
  await repository.markFileDownloaded(file.id, destination.uri);
}
