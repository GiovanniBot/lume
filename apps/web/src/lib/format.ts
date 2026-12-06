import { daysBetween, type Day, type Depth, type MasteryColor } from '@lume/core';
import type { ImportResult } from '../data/DataStore';

/** How far a concept goes. It describes the concept, never the learner. */
export const DEPTH_LABELS: Record<Depth, string> = {
  foundation: 'Base',
  essential: 'Essencial',
  deep: 'A fundo',
};

/** What each depth means, in the concept sheet. */
export const DEPTH_MEANING: Record<Depth, string> = {
  foundation: 'Outras ideias se apoiam nesta.',
  essential: 'Aparece o tempo todo em código de verdade.',
  deep: 'Vai além: detalhes internos, casos raros, padrões avançados.',
};

/** "1 conceito", "3 conceitos". */
export function plural(count: number, singular: string, pluralForm = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}

/** The line beside the streak, in Hoje's header and the sidebar. */
export function streakText(days: number, hasQuestions: boolean): string {
  if (days === 0) return hasQuestions ? 'Revise hoje para acender sua sequência.' : 'Sua sequência começa na primeira revisão.';
  return days === 1 ? '1 dia de estudo.' : `${days} dias seguidos estudando.`;
}

/** The hour (0–23) in the learner's timezone; the device's own when the zone is unknown. */
function hourIn(now: Date, timeZone: string): number {
  try {
    return Number(new Intl.DateTimeFormat('en-US', { hour: 'numeric', hourCycle: 'h23', timeZone }).format(now));
  } catch {
    return now.getHours();
  }
}

/** Hoje's title: "Bom dia" (5–11 h), "Boa tarde" (12–17 h) or "Boa noite", with the first name when there is one. */
export function greeting(now: Date, timeZone: string, displayName: string): string {
  const hour = hourIn(now, timeZone);
  const part = hour >= 5 && hour < 12 ? 'Bom dia' : hour >= 12 && hour < 18 ? 'Boa tarde' : 'Boa noite';
  const first = displayName.trim().split(/\s+/)[0];
  return first ? `${part}, ${first}` : part;
}

/** When the next review is, in words: "hoje", "amanhã", "em 3 dias", "em 12/01". */
export function relativeDay(day: Day, today: Day): string {
  const days = daysBetween(today, day);
  if (days <= 0) return 'hoje';
  if (days === 1) return 'amanhã';
  if (days < 7) return `em ${days} dias`;
  const [, month, date] = day.split('-');
  return `em ${date}/${month}`;
}

export const MASTERY_LABELS: Record<MasteryColor, string> = {
  grey: 'Sem perguntas',
  red: 'Começando',
  yellow: 'Firmando',
  green: 'Dominado',
};

/** What each colour means, in the concept sheet. */
export const MASTERY_MEANING: Record<MasteryColor, string> = {
  grey: 'Ainda não há perguntas sobre este conceito. Peça ao seu agente para te ensinar.',
  red: 'Está no começo: as revisões vêm com frequência, quase todo dia.',
  yellow: 'Está firmando: você já acerta, e as revisões vão ficando mais espaçadas.',
  green: 'Dominado: você acerta com folga, e ele só volta de tempos em tempos.',
};

/** After loading the sample pack: "19 perguntas de exemplo carregadas." (with the bases and exercises, when there are any). */
export function samplePackMessage({ added, exercises, lessons }: Pick<ImportResult, 'added' | 'exercises' | 'lessons'>): string {
  if (added === 0 && exercises === 0 && lessons === 0) return 'As perguntas de exemplo já estavam aqui.';
  if (exercises === 0 && lessons === 0) return `${plural(added, 'pergunta de exemplo carregada', 'perguntas de exemplo carregadas')}.`;
  const parts = [
    added > 0 ? plural(added, 'pergunta') : null,
    lessons > 0 ? plural(lessons, 'base') : null,
    exercises > 0 ? plural(exercises, 'exercício de código', 'exercícios de código') : null,
  ].filter((part) => part !== null);
  const list = parts.length > 1 ? `${parts.slice(0, -1).join(', ')} e ${parts.at(-1)}` : parts[0];
  return `Exemplos carregados: ${list}.`;
}

/** After importing a pack file: what came in, and what was already there. */
export function importMessage({ added, skipped, exercises }: ImportResult): string {
  const questions =
    skipped > 0
      ? `${plural(added, 'pergunta nova', 'perguntas novas')}. ${plural(skipped, 'já existia', 'já existiam')}.`
      : `${plural(added, 'pergunta importada', 'perguntas importadas')}.`;
  return exercises > 0 ? `${questions} ${plural(exercises, 'exercício de código importado', 'exercícios de código importados')}.` : questions;
}

/** "5 de dez." in the device's time zone. */
export function formatDate(timestamp: string): string {
  return new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short' }).format(new Date(timestamp));
}

/** "5 de dez., 14:30" in the device's time zone. */
export function formatDateTime(timestamp: string): string {
  return new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(
    new Date(timestamp),
  );
}
