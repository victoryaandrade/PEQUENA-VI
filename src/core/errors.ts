export class UserFacingError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UserFacingError';
  }
}
export function userMessage(
  error: unknown,
  fallback = 'Não foi possível concluir. Seus dados foram preservados. Tente novamente.',
): string {
  return error instanceof UserFacingError ? error.message : fallback;
}
