import { UserFacingError } from '../../core/errors.ts';
export function authFailure(error: { message?: string; code?: string } | null): void {
  if (!error) return;
  const messages: Record<string, string> = {
    invalid_credentials: 'E-mail ou senha incorretos.',
    email_not_confirmed: 'Confirme seu e-mail antes de entrar.',
    email_address_not_authorized:
      'O envio para este e-mail ainda não foi habilitado. Peça ao responsável pelo aplicativo para configurar o envio de mensagens.',
    user_already_exists: 'Este e-mail já está cadastrado. Tente entrar ou recuperar a senha.',
    weak_password: 'Escolha uma senha mais forte, com pelo menos 8 caracteres.',
    over_email_send_rate_limit: 'Aguarde alguns minutos antes de pedir outro e-mail.',
    over_request_rate_limit: 'Muitas tentativas. Aguarde alguns minutos.',
    otp_expired: 'Este link expirou ou já foi usado. Peça um novo e-mail.',
    same_password: 'Escolha uma senha diferente da atual.',
  };
  throw new UserFacingError(
    messages[error.code ?? ''] ??
      (/fetch|network|timeout|aborted/i.test(error.message ?? '')
        ? 'Não foi possível conectar. Confira a internet e tente novamente.'
        : 'Não foi possível concluir a operação da conta. Confira os dados e tente novamente.'),
  );
}
