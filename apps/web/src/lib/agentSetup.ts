import type { AgentToken } from '@lume/core';

/**
 * Whether the learner's agent is set up, as far as the app can tell: in local mode it works through a file on the
 * computer; in cloud mode it counts as connected once it created something (questions, a base, an exercise) or an
 * agent key was used. A connection by account (OAuth) that has not written anything yet is not visible here.
 */
export type AgentStatus = 'local' | 'connected' | 'not-connected';

export interface AgentSignals {
  mode: 'local' | 'cloud';
  /** What the agent created. */
  questions: number;
  lessons: number;
  exercises: number;
  /** The agent keys, when loaded. */
  tokens?: readonly Pick<AgentToken, 'lastUsedAt' | 'revokedAt'>[];
}

/** Anything the agent created: questions, a base or an exercise. */
export function hasAgentContent({ questions, lessons, exercises }: Pick<AgentSignals, 'questions' | 'lessons' | 'exercises'>): boolean {
  return questions + lessons + exercises > 0;
}

export function agentStatus(signals: AgentSignals): AgentStatus {
  if (signals.mode === 'local') return 'local';
  const keyUsed = (signals.tokens ?? []).some((token) => token.revokedAt === null && token.lastUsedAt !== null);
  return hasAgentContent(signals) || keyUsed ? 'connected' : 'not-connected';
}

/** The status line in Configurações. */
export const AGENT_STATUS_TEXT: Record<AgentStatus, string> = {
  local: 'Modo local: o agente usa um arquivo neste computador.',
  connected: 'Conectado: seu agente já trouxe conteúdo para o Lume.',
  'not-connected': 'Ainda não conectado.',
};

/** The first-run step "Conecte o seu agente": not seen, done ("Já conectei") or left for later. */
export type AgentStep = 'unseen' | 'done' | 'later';

const KEY = 'lume:agent-step';

/** Kept on this device, like the other one-time flags. */
export function readAgentStep(): AgentStep {
  try {
    const value = localStorage.getItem(KEY);
    return value === 'done' || value === 'later' ? value : 'unseen';
  } catch {
    return 'unseen';
  }
}

export function saveAgentStep(step: Exclude<AgentStep, 'unseen'>): void {
  try {
    localStorage.setItem(KEY, step);
  } catch {
    // No storage: the step may show again, which is harmless.
  }
}

/**
 * Hoje's quiet "Conecte o seu agente" card: cloud mode only, after the first-run step was left for later, while the
 * agent was never seen.
 */
export function showConnectNudge(step: AgentStep, status: AgentStatus): boolean {
  return step === 'later' && status === 'not-connected';
}
