import type { z } from 'zod';
import { AgentError } from './backend';

/** Where in the input a problem is, in the agent's terms: `perguntas[2].wrongAnswers[4]` (1-based items). */
function where(path: readonly PropertyKey[], root: string): string {
  let out = root;
  for (const part of path) out += typeof part === 'number' ? `[${part + 1}]` : `${out ? '.' : ''}${String(part)}`;
  return out;
}

/** One zod issue in Portuguese. The core schemas already speak Portuguese for their own rules. */
function issueText(issue: z.core.$ZodIssue): string {
  switch (issue.code) {
    case 'invalid_type':
      return issue.input === undefined ? 'campo obrigatório' : `tipo errado (esperado: ${issue.expected})`;
    case 'too_small':
      return issue.origin === 'array' ? `precisa de pelo menos ${String(issue.minimum)} itens` : issue.message;
    case 'too_big':
      return issue.origin === 'array' ? `aceita no máximo ${String(issue.maximum)} itens` : issue.message;
    case 'invalid_value':
      return `use um destes valores: ${issue.values.map(String).join(', ')}`;
    case 'unrecognized_keys':
      return `campos desconhecidos: ${issue.keys.join(', ')}`;
    default:
      return issue.message;
  }
}

/** Every problem of an invalid input, one per line, so the agent can fix them all at once. */
export function formatIssues(error: z.ZodError, root = ''): string {
  const lines = error.issues.slice(0, 15).map((issue) => {
    const at = where(issue.path, root);
    return `- ${at ? `${at}: ` : ''}${issueText(issue)}`;
  });
  if (error.issues.length > 15) lines.push(`- … e mais ${error.issues.length - 15} problemas.`);
  return lines.join('\n');
}

const NOTHING_SAVED = 'Nada desta chamada foi salvo.';

/** Translates one database message (without the batch prefix) into Portuguese with a next step. */
function translateMessage(message: string): string {
  let match: RegExpMatchArray | null;
  if ((match = message.match(/at most (\d+) questions created per hour/))) {
    return `Limite atingido: no máximo ${match[1]} perguntas criadas por hora. Espere a próxima hora cheia e crie o resto depois.`;
  }
  if ((match = message.match(/at most (\d+) active questions per concept \(([^)]+)\)/))) {
    return `Limite atingido: no máximo ${match[1]} perguntas ativas por conceito (${match[2]}). Aposente as fáceis demais ou repetidas com aposentar_pergunta e tente de novo.`;
  }
  if ((match = message.match(/at most (\d+) active questions/))) {
    return `Limite atingido: no máximo ${match[1]} perguntas ativas no total. Aposente perguntas que a pessoa já domina com aposentar_pergunta antes de criar outras.`;
  }
  if ((match = message.match(/at most (\d+) personal concepts/))) {
    return `Limite atingido: no máximo ${match[1]} conceitos pessoais. Use um conceito que já existe (listar_conceitos).`;
  }
  if ((match = message.match(/at most (\d+) journal entries per day/))) {
    return `Limite atingido: no máximo ${match[1]} anotações no diário por dia. Guarde só o essencial e anote o resto amanhã.`;
  }
  if ((match = message.match(/at most (\d+) exercises created per day/))) {
    return `Limite atingido: no máximo ${match[1]} exercícios criados por dia. Crie o resto amanhã.`;
  }
  if ((match = message.match(/at most (\d+) active exercises per concept \(([^)]+)\)/))) {
    return `Limite atingido: no máximo ${match[1]} exercícios ativos por conceito (${match[2]}). Aposente os que a pessoa já resolveu com aposentar_exercicio e tente de novo.`;
  }
  if ((match = message.match(/at most (\d+) active exercises/))) {
    return `Limite atingido: no máximo ${match[1]} exercícios ativos no total. Aposente os que a pessoa já resolveu com aposentar_exercicio antes de criar outros.`;
  }
  if ((match = message.match(/exercise not found: (\S+)/))) {
    return `Exercício não encontrado (ou já aposentado): ${match[1]}. Veja os ids com listar_exercicios.`;
  }
  if ((match = message.match(/at most (\d+) lessons created per day/))) {
    return `Limite atingido: no máximo ${match[1]} lições criadas por dia. Crie o resto amanhã.`;
  }
  if ((match = message.match(/at most (\d+) active lessons/))) {
    return `Limite atingido: no máximo ${match[1]} lições ativas. Aposente com aposentar_licao as de conceitos que a pessoa já consolidou antes de criar outras.`;
  }
  if ((match = message.match(/lesson not found: (\S+)/))) {
    return `Lição não encontrada (ou já aposentada): ${match[1]}. Veja os ids com listar_licoes.`;
  }
  if ((match = message.match(/unknown lesson field: (\S+)/))) {
    return `Campo desconhecido: ${match[1]}. Uma lição tem só conceptId, title e body.`;
  }
  if (/lesson_body_200_to_6000_chars/.test(message)) {
    return 'O texto da lição precisa ter de 200 a 6000 caracteres.';
  }
  if (/lesson_title_1_to_120_chars/.test(message)) {
    return 'O título da lição precisa ter de 1 a 120 caracteres.';
  }
  if ((match = message.match(/unknown field: (\S+)/))) {
    return `Campo desconhecido: ${match[1]}. Um exercício tem só conceptId, title, prompt, starterCode, tests e hints (o Lume nunca guarda a solução).`;
  }
  if (/exercise_tests_1_to_20_valid/.test(message)) {
    return 'Os testes precisam ser de 1 a 20, cada um só com name (até 160 caracteres) e code (até 2000), nenhum vazio.';
  }
  if ((match = message.match(/unknown concept: (\S+)/))) {
    return `Conceito desconhecido: ${match[1]}. Veja os ids com listar_conceitos ou crie um com criar_conceito.`;
  }
  if ((match = message.match(/unknown prerequisite: (\S+)/))) {
    return `Pré-requisito desconhecido: ${match[1]}. Use ids de listar_conceitos.`;
  }
  if ((match = message.match(/question not found: (\S+)/))) {
    return `Pergunta não encontrada (ou já aposentada): ${match[1]}. Veja os ids com listar_perguntas.`;
  }
  if ((match = message.match(/concept already exists: (\S+)/))) {
    return `Esse conceito já existe: ${match[1]}. Use esse id nas perguntas.`;
  }
  if (/question_options_distinct/.test(message)) {
    return 'As alternativas erradas precisam ser diferentes entre si e da resposta certa.';
  }
  return `O Lume recusou os dados: ${message}`;
}

/** Turns a Postgres/PostgREST error into a message the agent can act on. */
export function translateDbError(message: string): AgentError {
  if (/invalid agent token/.test(message)) {
    return new AgentError(
      'A chave do agente (LUME_TOKEN) não foi aceita: pode ter sido revogada ou copiada errado. ' +
        'Peça para a pessoa criar uma chave nova no Lume (aba Agente) e atualizar a configuração do MCP.',
    );
  }
  const batch = message.match(/^questions\[(\d+)\] rejected: (.*)$/s);
  if (batch) {
    return new AgentError(`Pergunta ${Number(batch[1]) + 1} recusada: ${translateMessage(batch[2]!)} ${NOTHING_SAVED}`);
  }
  const exerciseBatch = message.match(/^exercises\[(\d+)\] rejected: (.*)$/s);
  if (exerciseBatch) {
    return new AgentError(`Exercício ${Number(exerciseBatch[1]) + 1} recusado: ${translateMessage(exerciseBatch[2]!)} ${NOTHING_SAVED}`);
  }
  return new AgentError(translateMessage(message));
}

/** Network failures (fetch rejected) before any answer from the server. */
export function networkError(): AgentError {
  return new AgentError('Não consegui falar com o Lume (sem conexão ou servidor fora do ar). Tente de novo em instantes.');
}

/** The learner's OAuth access (session mode) stopped being accepted mid-conversation. */
export function sessionExpired(): AgentError {
  return new AgentError(
    'O acesso ao Lume expirou ou foi desfeito. Peça para a pessoa reconectar o Lume nos conectores do app e tente de novo.',
  );
}
