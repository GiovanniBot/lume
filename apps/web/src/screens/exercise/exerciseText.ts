import { allPassed, exerciseStatus, passedCount, type Exercise, type ExerciseStatus, type RunResult } from '@lume/core';
import { plural } from '../../lib/format';

/** The word for where the learner is on an exercise, on the concept sheet and Hoje. */
export const EXERCISE_STATUS_LABELS: Record<ExerciseStatus, string> = {
  new: 'Novo',
  started: 'Em andamento',
  solved: 'Resolvido',
};

export function exerciseStatusLabel(exercise: Pick<Exercise, 'passedAt' | 'attempts' | 'code'>): string {
  return EXERCISE_STATUS_LABELS[exerciseStatus(exercise)];
}

/** A short line under an exercise's title: "3 testes · última vez 2/3". */
export function exerciseProgressText(exercise: Pick<Exercise, 'tests' | 'lastPassed' | 'lastTotal'>): string {
  const tests = plural(exercise.tests.length, 'teste');
  return exercise.lastTotal !== null && exercise.lastPassed !== null ? `${tests} · última vez ${exercise.lastPassed}/${exercise.lastTotal}` : tests;
}

/** The heading over the test list after a run. */
export function runHeadline(result: RunResult): string {
  if (allPassed(result)) return result.tests.length === 1 ? 'O teste passou!' : `Todos os ${result.tests.length} testes passaram!`;
  if (result.status === 'syntax-error') return 'Erro de sintaxe';
  if (result.status === 'load-error') return 'Seu código não carregou';
  if (result.status === 'timeout') return 'Tempo esgotado';
  return `${passedCount(result)} de ${plural(result.tests.length, 'teste')} passando`;
}

/** What screen readers hear when a run ends: the outcome, then the first thing to look at. */
export function runAnnouncement(result: RunResult): string {
  const headline = runHeadline(result);
  if (allPassed(result)) return `${headline} Exercício resolvido.`;
  if (result.status !== 'done') return `${headline}. ${result.error ?? ''}`.trim();
  const failed = result.tests.find((test) => !test.passed);
  return failed ? `${headline}. Primeiro que falhou: ${failed.name}.` : `${headline}.`;
}

/** A piece of an exercise prompt: a paragraph (with `inline code`) or a fenced code block. */
export type PromptBlock = { kind: 'paragraph'; parts: PromptPart[] } | { kind: 'code'; code: string };
export type PromptPart = { kind: 'text'; text: string } | { kind: 'code'; text: string };

const FENCE = /^\s*```/;

/**
 * Reads the small Markdown the agent writes in a prompt: blank-line paragraphs, `inline code` and fenced blocks
 * (three backticks, an optional language). Everything else stays plain text: nothing here becomes HTML.
 */
export function parsePrompt(text: string): PromptBlock[] {
  const blocks: PromptBlock[] = [];
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  let paragraph: string[] = [];
  const flush = () => {
    const joined = paragraph.join('\n').trim();
    if (joined) blocks.push({ kind: 'paragraph', parts: inlineParts(joined) });
    paragraph = [];
  };
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index]!;
    if (FENCE.test(line)) {
      flush();
      const code: string[] = [];
      index++;
      while (index < lines.length && !FENCE.test(lines[index]!)) code.push(lines[index++]!);
      blocks.push({ kind: 'code', code: code.join('\n') });
    } else if (line.trim() === '') {
      flush();
    } else {
      paragraph.push(line);
    }
  }
  flush();
  return blocks;
}

function inlineParts(text: string): PromptPart[] {
  const parts: PromptPart[] = [];
  const pattern = /`([^`\n]+)`/g;
  let cursor = 0;
  for (const match of text.matchAll(pattern)) {
    if (match.index > cursor) parts.push({ kind: 'text', text: text.slice(cursor, match.index) });
    parts.push({ kind: 'code', text: match[1]! });
    cursor = match.index + match[0].length;
  }
  if (cursor < text.length) parts.push({ kind: 'text', text: text.slice(cursor) });
  return parts;
}
