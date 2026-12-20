import { z } from 'zod';
import type { SupabaseClient } from '@supabase/supabase-js';
import { UserFacingError } from '../../core/errors.ts';
import { blobBytes } from '../../core/storage/blob.ts';
import { isEntityKind, type StudioRepository } from '../workspace/studioRepository.ts';
import type { StoredFile } from '../../shared/types/studio.ts';
import type { RemoteRecord, SyncTransport } from './SyncEngine.ts';

export interface PrivateFileAccess {
  read: (ownerId: string, uri: string) => Promise<Uint8Array>;
}
const raw = z.record(z.string(), z.union([z.string(), z.number().finite(), z.null()]));
const version = z.number().int().min(0).max(Number.MAX_SAFE_INTEGER);
const pushSchema = z.object({ applied: z.boolean(), version, data: raw.nullish() });
const pageSchema = z.object({
  records: z.array(
    z.object({
      entityType: z.string().refine(isEntityKind),
      entityId: z.string().min(1).max(160),
      data: raw,
      version: version.min(1),
      sequence: version.min(1),
    }),
  ),
  cursor: version,
  hasMore: z.boolean(),
});
const extensions: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'audio/wav': 'wav',
  'audio/x-wav': 'wav',
  'audio/mp4': 'm4a',
  'audio/m4a': 'm4a',
  'audio/x-m4a': 'm4a',
  'audio/mpeg': 'mp4',
  'application/pdf': 'pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
  'text/plain': 'txt',
};

export function remoteFailure(
  error: { code?: string; message?: string; status?: number; statusCode?: string } | null,
): void {
  if (!error) return;
  if (['PGRST202', '42P01', '42883', 'PGRST205'].includes(error.code ?? ''))
    throw new UserFacingError(
      'A API da nuvem precisa ser configurada. Confira as migrations e permissões indicadas em docs/SUPABASE.md.',
    );
  if (error.status === 429 || error.statusCode === '429')
    throw new UserFacingError(
      'O serviço recebeu muitas solicitações. Aguarde um momento e tente sincronizar novamente.',
    );
  if (error.code === '42501' || error.status === 403 || error.statusCode === '403')
    throw new UserFacingError(
      'A operação foi recusada pelas permissões da conta. Confira as políticas do Supabase. Seus dados locais foram preservados.',
    );
  if (/quota|storage size|storage limit/i.test(error.message ?? ''))
    throw new UserFacingError(
      'O limite de armazenamento do serviço gratuito foi atingido. Seus dados continuam no dispositivo. Libere espaço na nuvem para tentar novamente.',
    );
  throw new UserFacingError(
    'A sincronização não terminou. Seus dados continuam no dispositivo. Confira a conexão e tente novamente.',
  );
}

export function privateFileLocation(ownerId: string, id: string, mime: string) {
  const extension = extensions[mime];
  if (
    !extension ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)
  )
    throw new UserFacingError('Formato de arquivo não suportado para sincronização.');
  return {
    extension,
    path: `${ownerId}/${id}.${extension}`,
    bucket: mime.startsWith('image/') ? 'pv-images' : 'pv-audio',
  };
}

export function createRemoteTransport(
  client: SupabaseClient,
  repository: StudioRepository,
  files: PrivateFileAccess,
): SyncTransport {
  return {
    async assertOwner(ownerId) {
      const { data, error } = await client.auth.getSession();
      if (error || data.session?.user.id !== ownerId)
        throw new UserFacingError(
          'Entre novamente nesta conta para sincronizar. A cópia local foi preservada.',
        );
    },
    async push(operation, payload, signal) {
      let data = { ...payload };
      if (operation.entityType === 'files') {
        if (payload.syncEnabled !== 1)
          throw new UserFacingError(
            'Este arquivo está somente no dispositivo. Habilite seu envio antes de sincronizar os conteúdos vinculados.',
          );
        const { path, bucket } = privateFileLocation(
          repository.ownerId,
          operation.entityId,
          String(payload.mime),
        );
        if (payload.cloudState !== 'uploaded' || payload.remotePath !== path) {
          if (typeof payload.localUri !== 'string')
            throw new UserFacingError(
              'O arquivo precisa estar disponível neste dispositivo para ser enviado.',
            );
          const maximum = String(payload.mime).startsWith('image/')
            ? 8 * 1024 * 1024
            : 25 * 1024 * 1024;
          if (Number(payload.size) > maximum)
            throw new UserFacingError(
              'O arquivo ultrapassa o limite de envio. A cópia local foi preservada.',
            );
          const bytes = await files.read(repository.ownerId, payload.localUri);
          if (
            bytes.byteLength <= 0 ||
            bytes.byteLength !== Number(payload.size) ||
            bytes.byteLength > maximum
          )
            throw new UserFacingError(
              'O tamanho do arquivo mudou ou o arquivo está incompleto. A cópia local foi preservada.',
            );
          const { error } = await client.storage
            .from(bucket)
            .upload(path, Uint8Array.from(bytes).buffer, {
              contentType: String(payload.mime),
              upsert: false,
            });
          if (
            error &&
            !('statusCode' in error && String(error.statusCode) === '409') &&
            !/already exists|duplicate/i.test(error.message)
          )
            remoteFailure(error);
        }
        data = { ...data, localUri: null, remotePath: path, cloudState: 'uploaded' };
      }
      const result = await client
        .rpc('pv_push', {
          p_operation_id: operation.id,
          p_entity_type: operation.entityType,
          p_entity_id: operation.entityId,
          p_base_version: operation.baseVersion,
          p_data: data,
        })
        .abortSignal(signal);
      remoteFailure(result.error);
      const parsed = pushSchema.safeParse(result.data);
      if (!parsed.success) throw new Error('Resposta remota inválida.');
      if (parsed.data.applied && operation.entityType === 'files')
        await repository.markFileUploaded(operation.entityId, String(data.remotePath));
      return { ...parsed.data, data: parsed.data.data ?? undefined };
    },
    async pull(cursor, signal) {
      const result = await client
        .rpc('pv_pull', { p_cursor: cursor, p_limit: 100 })
        .abortSignal(signal);
      remoteFailure(result.error);
      const parsed = pageSchema.safeParse(result.data);
      if (!parsed.success) throw new Error('Lote remoto inválido.');
      return { ...parsed.data, records: parsed.data.records as RemoteRecord[] };
    },
  };
}

export async function downloadRemoteBytes(
  client: SupabaseClient,
  repository: StudioRepository,
  file: StoredFile,
): Promise<{ bytes: Uint8Array; extension: string }> {
  const { data: session, error } = await client.auth.getSession();
  if (error || session.session?.user.id !== repository.ownerId)
    throw new UserFacingError('Entre nesta conta para recuperar o arquivo.');
  const { extension, path, bucket } = privateFileLocation(repository.ownerId, file.id, file.mime);
  if (file.remotePath !== path) throw new UserFacingError('Caminho privado de arquivo inválido.');
  const result = await client.storage.from(bucket).download(path);
  remoteFailure(result.error);
  if (!result.data) throw new Error('Arquivo remoto vazio.');
  const bytes = await blobBytes(result.data);
  if (bytes.length !== file.size)
    throw new UserFacingError('O download ficou incompleto. Tente novamente.');
  return { bytes, extension };
}
