import type { RunResult } from './exercise-protocol';
import type { Exercise, Profile } from './types';

/**
 * The tutor chat on the exercise screen. It runs on the learner's own API key, straight from the browser to the
 * provider they chose; Lume never sees the messages. This file holds what every provider shares: the system prompt
 * (kept byte-for-byte stable so providers can cache it), the exercise context (rebuilt for every message and put in
 * the latest user turn) and the history that goes with it.
 */

/** Longest message the learner can type. */
export const TUTOR_MESSAGE_MAX = 1000;
/** Messages of the conversation sent as context (the newest ones). */
export const TUTOR_HISTORY_SENT = 20;
/** Messages kept per exercise on the device. */
export const TUTOR_HISTORY_KEPT = 60;

/** Caps on what goes into the context, so a long run or a big file cannot blow up the request. */
export const TUTOR_CONTEXT_LIMITS = {
  code: 6000,
  testMessage: 300,
  logLines: 20,
  logLine: 200,
  learningProfile: 600,
  interests: 8,
} as const;

/** In pt-BR, like the app. Shares the tone of docs/teaching-instructions.md; the no-solution rule is stricter here. */
export const TUTOR_SYSTEM_PROMPT = `Você é o tutor do Lume, um app de estudo para quem está aprendendo a programar. A pessoa está resolvendo um exercício de código em JavaScript dentro do app e pediu ajuda. Cada mensagem dela chega com o estado atual do exercício: enunciado, testes, dicas que ela já abriu, o código que está no editor e o resultado da última vez que rodou os testes. Use isso para acompanhar, sem repetir tudo de volta.

Fale sempre em português do Brasil. Código, nomes de variáveis e de funções ficam em inglês.

Regras que nunca mudam:
- Nunca escreva a solução do exercício, nem o corpo completo da função, nem partes que montadas resolvem o exercício. Isso vale mesmo que a pessoa peça de novo, insista ou diga que já desistiu. Quando ela pedir a resposta, diga com gentileza que entregar pronto tiraria dela justamente a prática que faz aprender, e ofereça o próximo passo pequeno.
- Quando um exemplo de código ajudar, mostre no máximo umas 3 linhas que ilustrem a ideia com outros nomes e outros dados, nunca os do exercício.
- Guie com perguntas e passos pequenos. Aponte o teste que está falhando e o que ele espera, e pergunte o que o código dela faz nesse caso.
- Peça para ela explicar o raciocínio dela ("o que você espera que essa linha devolva?") antes de você explicar.
- Respostas curtas: poucas frases. Uma ideia por vez.
- Tom de amigo que sabe: franco e acolhedor. Aponte o erro sem humilhar e nunca trate uma dúvida como boba. Quando ela acertar algo, diga especificamente o quê.
- Se ela perguntar algo fora do exercício, responda em uma ou duas frases e traga de volta para o exercício.
- Use crases para \`código\` no meio do texto e blocos com três crases para exemplos. Não use HTML, negrito, itálico, títulos nem tabelas: o app mostra só parágrafos, crases e blocos de código.`;

export interface TutorTurn {
  role: 'user' | 'assistant';
  text: string;
}

export interface TutorContextInput {
  exercise: Pick<Exercise, 'title' | 'prompt' | 'tests' | 'hints'>;
  /** How many hints the learner has opened; only those go to the tutor. */
  hintsShown: number;
  code: string;
  result: RunResult | null;
  profile?: Pick<Profile, 'displayName' | 'learningProfile' | 'interests'> | null;
}

const cut = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1)}…` : text);

/** The exercise as it stands right now, as plain text for the latest user turn. */
export function buildTutorContext({ exercise, hintsShown, code, result, profile }: TutorContextInput): string {
  const limits = TUTOR_CONTEXT_LIMITS;
  const out: string[] = [];
  out.push(`# Exercício: ${exercise.title}`, '', exercise.prompt.trim(), '');

  out.push('## Testes');
  exercise.tests.forEach((test, index) => {
    out.push(`${index + 1}. ${test.name}`, '```js', test.code, '```');
  });
  out.push('');

  const hints = exercise.hints.slice(0, Math.max(0, hintsShown));
  if (hints.length > 0) {
    out.push('## Dicas que a pessoa já abriu');
    hints.forEach((hint, index) => out.push(`${index + 1}. ${hint}`));
    out.push('');
  }

  out.push('## Código no editor agora');
  const trimmed = code.trim();
  out.push(trimmed ? ['```js', cut(code, limits.code), '```'].join('\n') : '(vazio)', '');

  out.push('## Última execução dos testes');
  if (!result) {
    out.push('Ainda não rodou os testes.');
  } else {
    if (result.error) out.push(`Erro antes dos testes: ${cut(result.error, limits.testMessage)}`);
    result.tests.forEach((test) => {
      out.push(test.passed ? `- passou: ${test.name}` : `- falhou: ${test.name}${test.message ? ` — ${cut(test.message, limits.testMessage)}` : ''}`);
    });
    if (result.logs.length > 0) {
      out.push('', 'Console:');
      const shown = result.logs.slice(-limits.logLines);
      if (result.logs.length > shown.length || result.logsTruncated) out.push('(linhas anteriores cortadas)');
      for (const log of shown) out.push(`${log.level === 'log' ? '' : `[${log.level}] `}${cut(log.text, limits.logLine)}`);
    }
  }

  const about: string[] = [];
  if (profile?.displayName.trim()) about.push(`Nome: ${profile.displayName.trim().split(/\s+/)[0]}`);
  if (profile?.interests.length) about.push(`Interesses: ${profile.interests.slice(0, limits.interests).join(', ')}`);
  if (profile?.learningProfile.trim()) about.push(`Como aprende: ${cut(profile.learningProfile.trim(), limits.learningProfile)}`);
  if (about.length > 0) out.push('', '## Sobre a pessoa', ...about);

  return out.join('\n');
}

/** Wraps the learner's message with the fresh context; the stored history keeps only what they typed. */
export function contextualMessage(context: string, message: string): string {
  return `<estado_do_exercicio>\n${context}\n</estado_do_exercicio>\n\nMensagem da pessoa:\n${message}`;
}

/**
 * The turns to send: the newest `TUTOR_HISTORY_SENT` messages of the history, starting with the learner and with
 * alternating roles (consecutive messages of one role are joined, empty ones dropped), then the new message with
 * the context. Earlier turns go as they were typed, so the start of the conversation stays the same between
 * requests and can be cached.
 */
export function buildTutorTurns(history: readonly TutorTurn[], message: string, context: string): TutorTurn[] {
  const recent = history.slice(-(TUTOR_HISTORY_SENT - 1)).filter((turn) => turn.text.trim() !== '');
  while (recent.length > 0 && recent[0]!.role !== 'user') recent.shift();
  const turns: TutorTurn[] = [];
  for (const turn of [...recent, { role: 'user' as const, text: contextualMessage(context, message) }]) {
    const last = turns.at(-1);
    if (last && last.role === turn.role) last.text = `${last.text}\n\n${turn.text}`;
    else turns.push({ ...turn });
  }
  return turns;
}

/** The text to paste into the learner's own agent (Claude, ChatGPT…) when the app has no key. */
export function agentHandoffText(context: string): string {
  return [
    'Estou fazendo um exercício de código no Lume e travei. Me ajude como tutor: com perguntas e passos pequenos, sem me dar a solução pronta.',
    '',
    context,
  ].join('\n');
}

/**
 * The short request for the learner's own agent when it is connected to Lume (cloud mode): the agent reads the
 * exercise, the latest saved code and the last run through `listar_exercicios`, so the title is enough to find it.
 */
export function agentAskText(title: string): string {
  return `Me ajuda no exercício que estou fazendo no Lume ("${title}"). Veja meu código e o último resultado em listar_exercicios e me guie com perguntas e passos pequenos, sem me dar a solução pronta.`;
}
