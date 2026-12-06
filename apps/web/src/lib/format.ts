import { daysBetween, type Day, type Depth, type MasteryColor } from '@lume/core';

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

/** After loading the sample pack: "19 perguntas de exemplo carregadas." */
export function samplePackMessage(added: number): string {
  return added > 0
    ? `${plural(added, 'pergunta de exemplo carregada', 'perguntas de exemplo carregadas')}.`
    : 'As perguntas de exemplo já estavam aqui.';
}

/** "5 de dez., 14:30" in the device's time zone. */
export function formatDateTime(timestamp: string): string {
  return new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(
    new Date(timestamp),
  );
}
