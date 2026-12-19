export const LOCAL_OWNER_ID = '00000000-0000-4000-8000-000000000001';
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export function databaseForUser(userId: string | null): string {
  if (!userId) return 'escreva-local-v1.db';
  if (!uuid.test(userId)) throw new Error('Identificador de conta inválido.');
  return `escreva-user-${userId.toLowerCase()}.db`;
}
export function storageScope(userId: string | null): string {
  if (!userId) return 'local';
  if (!uuid.test(userId)) throw new Error('Identificador de conta inválido.');
  return userId.toLowerCase();
}
