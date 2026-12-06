import type { TutorTurn } from '@lume/core';

export const PROVIDER_IDS = ['anthropic', 'openai', 'gemini'] as const;
export type ProviderId = (typeof PROVIDER_IDS)[number];

export interface ModelOption {
  id: string;
  label: string;
}

export interface ChatRequest {
  apiKey: string;
  model: string;
  /** Stable between requests, so the provider can cache it. */
  system: string;
  turns: TutorTurn[];
  /** Cap on the reply: the learner pays for it. */
  maxTokens?: number;
  signal?: AbortSignal;
  onText: (delta: string) => void;
}

/** How a reply ended. `stopped`: the learner pressed "Parar". */
export type ChatEnd = 'done' | 'max_tokens' | 'refusal' | 'stopped';

export interface TutorProvider {
  id: ProviderId;
  /** "Claude (Anthropic)". */
  label: string;
  /** Where the learner creates a key. */
  keyUrl: string;
  /** What a key starts with, shown as the field's placeholder. */
  keyPlaceholder: string;
  listModels(apiKey: string, signal?: AbortSignal): Promise<ModelOption[]>;
  /** The model picked when the learner has not chosen one, from the list the provider returned. */
  defaultModel(models: readonly ModelOption[]): string | null;
  streamChat(request: ChatRequest): Promise<ChatEnd>;
}

export type TutorErrorKind = 'auth' | 'credit' | 'rate' | 'model' | 'overloaded' | 'network' | 'other';

/** A provider problem, with what to tell the learner in plain pt-BR. */
export class TutorError extends Error {
  constructor(
    readonly kind: TutorErrorKind,
    message: string,
  ) {
    super(message);
    this.name = 'TutorError';
  }
}

export const TUTOR_ERROR_TEXT: Record<TutorErrorKind, string> = {
  auth: 'A chave não foi aceita pelo provedor. Confira se copiou a chave inteira em Configurações → IA no app.',
  credit: 'A conta do provedor está sem crédito ou sem cota. Confira o saldo e a cobrança no site do provedor.',
  rate: 'Muitas mensagens em pouco tempo para essa chave. Espere um minuto e tente de novo.',
  model: 'Esse modelo não está disponível para essa chave. Escolha outro em Configurações → IA no app.',
  overloaded: 'O provedor está sobrecarregado agora. Tente de novo daqui a pouco.',
  network: 'Não conseguimos falar com o provedor. Confira a internet e tente de novo.',
  other: 'O provedor recusou o pedido. Tente de novo; se continuar, teste a chave em Configurações → IA no app.',
};

export const tutorError = (kind: TutorErrorKind) => new TutorError(kind, TUTOR_ERROR_TEXT[kind]);

/** The kind of error behind an HTTP status (with the provider's own error code, when it tells). */
export function errorKindFromStatus(status: number, code?: string): TutorErrorKind {
  if (code && /insufficient_quota|billing|credit/i.test(code)) return 'credit';
  if (status === 401 || status === 403) return 'auth';
  if (status === 402) return 'credit';
  if (status === 404) return 'model';
  if (status === 429) return 'rate';
  if (status === 503 || status === 529) return 'overloaded';
  return 'other';
}

/** Reply cap for the tutor's short answers (a cost limit on the learner's own account). */
export const TUTOR_MAX_TOKENS = 4096;
