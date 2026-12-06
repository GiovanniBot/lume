/** The `authorization_id` Supabase's OAuth server puts in the consent screen's address, or `null`. */
export function authorizationIdFrom(search: string): string | null {
  const id = new URLSearchParams(search).get('authorization_id')?.trim();
  return id ? id : null;
}

/** How the app asking for access is named on screen. Registered names can be empty or very long. */
export function clientLabel(name: string | null | undefined): string {
  const trimmed = name?.trim() ?? '';
  if (!trimmed) return 'Um aplicativo';
  return trimmed.length > 60 ? `${trimmed.slice(0, 59)}…` : trimmed;
}

/** The host the learner goes back to (`chatgpt.com`), or `null` when the address can't be read. */
export function redirectHost(uri: string): string | null {
  try {
    const { host, protocol } = new URL(uri);
    // Native apps register custom schemes (`claude://…`) without a host worth showing.
    return host && (protocol === 'https:' || protocol === 'http:') ? host : null;
  } catch {
    return null;
  }
}

/** What an agent connected to the Lume can do, in the learner's words. Mirrors the MCP tools. */
export const CONSENT_CAN = [
  'Ler o seu mapa, o seu perfil de estudo e o diário',
  'Criar e aposentar perguntas para as suas revisões',
  'Criar conceitos pessoais e anotar no diário',
] as const;

export const CONSENT_CANNOT = 'Não vê a sua senha e não apaga a sua conta.';

export const CONSENT_EXPIRED = 'Esse pedido expirou ou já foi usado. Volte ao app que pediu acesso e tente de novo.';
