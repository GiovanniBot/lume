import { LIMITS } from '@lume/core';
import { UserFacingError } from '../DataStore';

interface MaybeError {
  message: string;
  code?: string;
}

/** Turns Supabase Auth errors into short pt-BR messages; unknown ones get a generic text. */
export function authError(error: MaybeError): UserFacingError {
  const message = error.message.toLowerCase();
  if (error.code === 'invalid_credentials' || message.includes('invalid login credentials')) {
    return new UserFacingError('E-mail ou senha não conferem.');
  }
  if (error.code === 'email_not_confirmed' || message.includes('email not confirmed')) {
    return new UserFacingError('Falta confirmar o seu e-mail. Procure a mensagem que enviamos.');
  }
  if (error.code === 'user_already_exists' || message.includes('already registered')) {
    return new UserFacingError('Já existe uma conta com este e-mail. Que tal entrar?');
  }
  if (error.code === 'weak_password' || message.includes('password should be')) {
    return new UserFacingError('Escolha uma senha mais forte, com pelo menos 8 caracteres.');
  }
  if (error.code === 'over_email_send_rate_limit' || message.includes('rate limit')) {
    return new UserFacingError('Muitas tentativas seguidas. Espere um minuto e tente de novo.');
  }
  return new UserFacingError('Não deu certo agora. Confira sua conexão e tente de novo.');
}

/** The consent screen's request is gone (expired, already used) or could not be read. */
export function oauthError(): UserFacingError {
  return new UserFacingError('Esse pedido expirou ou já foi usado. Volte ao app que pediu acesso e tente de novo.');
}

/** Database errors: limit messages are raised by our triggers; everything else is generic. */
export function dataError(error: MaybeError): UserFacingError {
  if (error.message.includes('active agent tokens')) {
    return new UserFacingError(`Você já tem ${LIMITS.activeAgentTokens} chaves ativas. Revogue uma que não usa mais antes de criar outra.`);
  }
  if (error.message.includes('journal entries per day')) {
    return new UserFacingError(`Você já guardou ${LIMITS.journalEntriesPerDay} anotações no diário hoje. Guarde o resto amanhã.`);
  }
  if (error.message.includes('notes created per day')) {
    return new UserFacingError(`Você já guardou ${LIMITS.notesCreatedPerDay} trechos hoje. Guarde o resto amanhã.`);
  }
  if (error.message.includes(`at most ${LIMITS.notesPerUser} notes`)) {
    return new UserFacingError(`Você já tem ${LIMITS.notesPerUser} anotações. Remova algumas que não usa mais para guardar outras.`);
  }
  if (error.message.startsWith('unknown lesson')) {
    return new UserFacingError('Essa base não existe mais.');
  }
  if (error.message.startsWith('limit reached')) {
    return new UserFacingError('Você chegou a um limite do Lume. Libere espaço e tente de novo.');
  }
  return new UserFacingError('Não foi possível salvar agora. Confira sua conexão e tente de novo.');
}

/** Returns the data of a Supabase response or throws a learner-friendly error. */
export function unwrap<T>({ data, error }: { data: T | null; error: MaybeError | null }): T {
  if (error) throw dataError(error);
  if (data === null) throw new UserFacingError('Não encontramos esses dados.');
  return data;
}
