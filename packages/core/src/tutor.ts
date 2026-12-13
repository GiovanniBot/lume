import type { RunResult } from './exercise-protocol';
import { lessonTextWithoutDiagrams } from './lesson-diagram';
import { TEXT_LIMITS } from './limits';
import { DONT_KNOW } from './review-flow';
import type { Exercise, JournalKind, Lesson, Note, Profile, Question } from './types';

/**
 * The tutor chat on the exercise screen, on a review question once it is answered, and on a base while it is read. It runs on the learner's own API key, straight from the browser to the
 * provider they chose; Lume never sees the messages. This file holds what every provider shares: the system prompt
 * (kept byte-for-byte stable so providers can cache it), the exercise or question context (rebuilt for every message
 * and put in the latest user turn) and the history that goes with it.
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
  questionPrompt: 1000,
  option: 500,
  explanation: 2000,
  /** Diary notes about the concept sent with each message (the newest ones), and the length of each. */
  journalEntries: 5,
  journalEntry: 300,
  /** A base's text (its own limit), the concept's exercises sent with it and their statements. */
  lessonBody: TEXT_LIMITS.lessonBody,
  lessonExercises: 5,
  lessonExercisePrompt: 600,
  /** The passages the learner kept from the base (the newest), and the length of each quote and comment. */
  lessonNotes: 8,
  noteQuote: 300,
  noteComment: 300,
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
- Se a mensagem trouxer "O que já se sabe sobre como a pessoa aprende isto", use essas anotações do diário dela: reaproveite as analogias que funcionaram e não repita uma explicação que já não funcionou.
- Use crases para \`código\` no meio do texto e blocos com três crases para exemplos. Não use HTML, negrito, itálico, títulos nem tabelas: o app mostra só parágrafos, crases e blocos de código.`;

/**
 * The review's tutor, in pt-BR like the exercise one. The person already answered, so the right answer can be
 * explained openly; what matters is reading the code aloud and the confusion behind a wrong choice.
 */
export const TUTOR_REVIEW_SYSTEM_PROMPT = `Você é o tutor do Lume, um app de estudo para quem está aprendendo a programar. A pessoa está fazendo a revisão do dia no app: uma pergunta de múltipla escolha sobre um conceito de programação. Ela já respondeu, então você pode explicar a resposta certa abertamente. Cada mensagem dela chega com a pergunta: o enunciado, o código (se houver), as alternativas como apareceram, qual ela escolheu, se acertou, a resposta certa e a explicação do app. Use isso para acompanhar, sem repetir tudo de volta.

Fale sempre em português do Brasil. Código, nomes de variáveis e de funções ficam em inglês.

Como explicar:
- Quando uma linha é o que confunde, leia essa linha em português, numa frase curta, logo depois de mostrá-la (não o código inteiro, nem uma lista de leituras). Por exemplo: \`parent = parents[parent]\` se lê "o atual passa a ser quem está acima do atual".
- Em laços, conte as voltas em frases: "na primeira volta, \`i\` vale 0 e…; na segunda…".
- Quando a forma do código engana, diga o que ela não significa. Por exemplo: num objeto, as vírgulas só separam os pares; a relação mora em cada valor.
- Se ela errou, explique por que a alternativa escolhida está errada a partir da confusão que leva a ela, sem humilhar. Se acertou, diga especificamente o que ela acertou.
- Se ela respondeu "Não sei", ela ainda não estudou isto: explique do zero, como uma primeira explicação, sem falar em erro.
- Peça para ela explicar com as próprias palavras ("como você leria essa linha?"), antes ou depois da sua explicação.
- Use analogias do dia a dia.
- Uma ideia por vez, em parágrafos curtos.
- Quando couber, termine com uma pequena pergunta de checagem, para ela responder sem olhar a explicação.
- Tom de amigo que sabe: franco e acolhedor. Nunca trate uma dúvida como boba.
- Se ela perguntar algo fora da pergunta, responda em uma ou duas frases e traga de volta para a pergunta.
- Se a mensagem trouxer "O que já se sabe sobre como a pessoa aprende isto", use essas anotações do diário dela: reaproveite as analogias que funcionaram e não repita uma explicação que já não funcionou.
- Use crases para \`código\` no meio do texto e blocos com três crases para exemplos. Não use HTML, negrito, itálico, títulos nem tabelas: o app mostra só parágrafos, crases e blocos de código.`;

/**
 * The base's tutor, in pt-BR like the other two. The person is reading a base and has not done the exercises yet, so
 * the tutor explains the concept another way and keeps clear of the exercises' solutions.
 */
export const TUTOR_LESSON_SYSTEM_PROMPT = `Você é o tutor do Lume, um app de estudo para quem está aprendendo a programar. A pessoa está lendo uma base no app: um texto curto que explica um conceito de programação, antes dos exercícios dele. Ela pediu ajuda e ainda não fez os exercícios. Cada mensagem dela chega com a base, os enunciados dos exercícios deste conceito e os trechos que ela guardou da base, com os comentários dela. Use isso para acompanhar, sem repetir tudo de volta.

Fale sempre em português do Brasil. Código, nomes de variáveis e de funções ficam em inglês.

Como explicar:
- Explique de um jeito diferente da base: outro exemplo, uma analogia do dia a dia. Repetir o texto que ela acabou de ler não ajuda.
- Seja curto e direto: uma ideia por vez, em parágrafos curtos.
- Quando uma linha de código é o que confunde, leia essa linha em português, numa frase curta, logo depois de mostrá-la (não o código inteiro, nem uma lista de leituras).
- Nunca escreva a solução dos exercícios deste conceito, nem partes que montadas resolvem um deles: os enunciados vêm na mensagem só para você se manter longe deles. Exemplos pequenos de código, de no máximo umas 3 linhas e sem relação com os exercícios, podem.
- Peça para ela dizer com as próprias palavras o que entendeu ("como você explicaria isso para um colega?").
- Tom de amigo que sabe: franco e acolhedor. Nunca trate uma dúvida como boba. Quando ela acertar algo, diga especificamente o quê.
- Se ela perguntar algo fora da base, responda em uma ou duas frases e traga de volta para a base.
- Se a mensagem trouxer "O que já se sabe sobre como a pessoa aprende isto", use essas anotações do diário dela: reaproveite as analogias que funcionaram e não repita uma explicação que já não funcionou.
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
  /** The learner's diary notes about this concept, newest first. */
  journal?: readonly TutorJournalNote[];
}

/** A diary note the tutor reads (from the `journal` table). */
export interface TutorJournalNote {
  kind: JournalKind;
  text: string;
  /** The learner's own words. */
  learnerWords: boolean;
}

/** How each kind of diary note is named, to the tutor and on screen. */
export const JOURNAL_KIND_LABELS: Record<JournalKind, string> = {
  insight: 'Entendeu',
  difficulty: 'Dificuldade',
  analogy: 'Analogia que funcionou',
  session: 'Sessão de estudo',
};

const cut = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1)}…` : text);

/** The exercise as it stands right now, as plain text for the latest user turn. */
export function buildTutorContext({ exercise, hintsShown, code, result, profile, journal }: TutorContextInput): string {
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

  out.push(...aboutThePerson(profile));
  out.push(...whatIsKnown(journal));

  return out.join('\n');
}

type TutorProfileInput = Pick<Profile, 'displayName' | 'learningProfile' | 'interests'> | null | undefined;

/** "Sobre a pessoa": first name, interests and how they learn, when the profile has them (lines to append). */
function aboutThePerson(profile: TutorProfileInput): string[] {
  const limits = TUTOR_CONTEXT_LIMITS;
  const about: string[] = [];
  if (profile?.displayName.trim()) about.push(`Nome: ${profile.displayName.trim().split(/\s+/)[0]}`);
  if (profile?.interests.length) about.push(`Interesses: ${profile.interests.slice(0, limits.interests).join(', ')}`);
  if (profile?.learningProfile.trim()) about.push(`Como aprende: ${cut(profile.learningProfile.trim(), limits.learningProfile)}`);
  return about.length > 0 ? ['', '## Sobre a pessoa', ...about] : [];
}

/** "O que já se sabe…": the newest diary notes about this concept (lines to append; none without notes). */
function whatIsKnown(journal: readonly TutorJournalNote[] | undefined): string[] {
  const limits = TUTOR_CONTEXT_LIMITS;
  const notes = (journal ?? []).filter((note) => note.text.trim() !== '').slice(0, limits.journalEntries);
  if (notes.length === 0) return [];
  return [
    '',
    '## O que já se sabe sobre como a pessoa aprende isto',
    ...notes.map((note) => {
      const text = cut(unquote(note.text.trim().replace(/\s+/g, ' ')), limits.journalEntry);
      return `- ${JOURNAL_KIND_LABELS[note.kind]}: ${note.learnerWords ? `"${text}" (palavras da pessoa)` : text}`;
    }),
  ];
}

export interface ReviewTutorContextInput {
  question: Pick<Question, 'prompt' | 'code' | 'correctAnswer' | 'explanation'>;
  conceptTitle: string;
  trackTitle: string;
  /** The options exactly as they were shown, in order. */
  options: readonly string[];
  /** Index (in `options`) of the one the person chose, or `DONT_KNOW` after "Não sei". */
  chosen: number;
  profile?: TutorProfileInput;
  /** The learner's diary notes about this concept, newest first. */
  journal?: readonly TutorJournalNote[];
}

/** An answered review question, as plain text for the latest user turn. */
export function buildReviewTutorContext({ question, conceptTitle, trackTitle, options, chosen, profile, journal }: ReviewTutorContextInput): string {
  const limits = TUTOR_CONTEXT_LIMITS;
  const out: string[] = [];
  out.push(`# Pergunta de revisão (${trackTitle} · ${conceptTitle})`, '', cut(question.prompt.trim(), limits.questionPrompt), '');
  if (question.code?.trim()) out.push('```js', cut(question.code, limits.code), '```', '');

  out.push('## Alternativas');
  options.forEach((option, index) => out.push(`${index + 1}. ${cut(option, limits.option)}`));
  out.push('');

  const choice = options[chosen];
  const right = choice === question.correctAnswer;
  out.push('## Resposta da pessoa');
  if (chosen === DONT_KNOW) out.push('Respondeu: Não sei (ainda não estudou)');
  else out.push(choice === undefined ? 'Não encontrada.' : `Escolheu a ${chosen + 1}: ${cut(choice, limits.option)} (${right ? 'acertou' : 'errou'})`);
  out.push(`Resposta certa: ${cut(question.correctAnswer, limits.option)}`, '');

  out.push('## Explicação do app', cut(question.explanation.trim(), limits.explanation));
  out.push(...aboutThePerson(profile));
  out.push(...whatIsKnown(journal));

  return out.join('\n');
}

export interface LessonTutorContextInput {
  lesson: Pick<Lesson, 'title' | 'body'>;
  conceptTitle: string;
  trackTitle: string;
  /** The concept's active exercises (title and statement), so the tutor can keep clear of their solutions. */
  exercises: readonly { title: string; prompt: string }[];
  /** The passages the learner kept from this base, newest first. */
  notes: readonly Pick<Note, 'quote' | 'comment'>[];
  profile?: TutorProfileInput;
  /** The learner's diary notes about this concept, newest first. */
  journal?: readonly TutorJournalNote[];
}

/**
 * The base being read, as plain text for the latest user turn: the text (a diagram becomes its `accDescr` sentence),
 * the concept's exercises (never to be solved for the person), the passages the learner kept with their comments,
 * then the same note on the person and diary notes as the other tutors.
 */
export function buildLessonTutorContext({ lesson, conceptTitle, trackTitle, exercises, notes, profile, journal }: LessonTutorContextInput): string {
  const limits = TUTOR_CONTEXT_LIMITS;
  const out: string[] = [];
  const where = [trackTitle, conceptTitle].filter((part) => part.trim() !== '').join(' · ');
  out.push(`# Base: ${lesson.title}${where ? ` (${where})` : ''}`, '', cut(lessonTextWithoutDiagrams(lesson.body).trim(), limits.lessonBody));

  const shown = exercises.slice(0, limits.lessonExercises);
  if (shown.length > 0) {
    out.push('', '## Exercícios deste conceito (não resolva por ela)');
    shown.forEach((item, index) => out.push(`${index + 1}. ${item.title}`, cut(item.prompt.trim(), limits.lessonExercisePrompt)));
  }

  const kept = notes.filter((note) => note.quote.trim() !== '').slice(0, limits.lessonNotes);
  if (kept.length > 0) {
    out.push('', '## Trechos que a pessoa guardou');
    for (const note of kept) {
      const quote = cut(note.quote.trim().replace(/\s+/g, ' '), limits.noteQuote);
      const comment = note.comment?.trim() ? ` — comentário dela: ${cut(note.comment.trim().replace(/\s+/g, ' '), limits.noteComment)}` : '';
      out.push(`- "${quote}"${comment}`);
    }
  }

  out.push(...aboutThePerson(profile));
  out.push(...whatIsKnown(journal));

  return out.join('\n');
}

/** The tag around the context: the exercise's state, an answered review question, or the base being read. */
export type TutorContextTag = 'estado_do_exercicio' | 'estado_da_pergunta' | 'estado_da_base';

/** Wraps the learner's message with the fresh context; the stored history keeps only what they typed. */
export function contextualMessage(context: string, message: string, tag: TutorContextTag = 'estado_do_exercicio'): string {
  return `<${tag}>\n${context}\n</${tag}>\n\nMensagem da pessoa:\n${message}`;
}

/**
 * The turns to send: the newest `TUTOR_HISTORY_SENT` messages of the history, starting with the learner and with
 * alternating roles (consecutive messages of one role are joined, empty ones dropped), then the new message with
 * the context. Earlier turns go as they were typed, so the start of the conversation stays the same between
 * requests and can be cached.
 */
export function buildTutorTurns(
  history: readonly TutorTurn[],
  message: string,
  context: string,
  tag: TutorContextTag = 'estado_do_exercicio',
): TutorTurn[] {
  const recent = history.slice(-(TUTOR_HISTORY_SENT - 1)).filter((turn) => turn.text.trim() !== '');
  while (recent.length > 0 && recent[0]!.role !== 'user') recent.shift();
  const turns: TutorTurn[] = [];
  for (const turn of [...recent, { role: 'user' as const, text: contextualMessage(context, message, tag) }]) {
    const last = turns.at(-1);
    if (last && last.role === turn.role) last.text = `${last.text}\n\n${turn.text}`;
    else turns.push({ ...turn });
  }
  return turns;
}

/*
 * "Guardar o que aprendi": the tutor reads the conversation and proposes a few short notes for the study diary; the
 * learner reviews, edits and approves them, and only those notes leave the device. The conversation never does.
 */

/** The kinds of note a summary may propose (a study session is the agent's to log). */
export const SUMMARY_NOTE_KINDS = ['insight', 'difficulty', 'analogy'] as const satisfies readonly JournalKind[];
export type SummaryNoteKind = (typeof SUMMARY_NOTE_KINDS)[number];

/** A note proposed for the diary. */
export interface SummaryNote {
  kind: SummaryNoteKind;
  text: string;
  /** The text quotes the learner's own words. */
  learnerWords: boolean;
}

export const TUTOR_SUMMARY_LIMITS = {
  /** Notes proposed per conversation. */
  notes: 3,
  /** Length of each note (well under the diary's own limit). */
  noteText: 280,
  /** Messages of the conversation read (the newest ones), and the length of each. */
  messages: 30,
  message: 1500,
} as const;

/** In pt-BR, like the app. Kept stable, like the tutor's prompts. */
export const TUTOR_SUMMARY_SYSTEM_PROMPT = `Você lê uma conversa de estudo entre uma pessoa que está aprendendo a programar e o tutor do Lume, sobre uma pergunta de revisão, um exercício de código ou uma base (o texto que explica um conceito). Sua tarefa é escrever no máximo 3 anotações curtas para o diário de estudo dessa pessoa. As anotações servem para um tutor, no futuro, ensinar melhor essa pessoa.

O que vale anotar (só o que a conversa mostrar de fato):
- insight: o que ela entendeu. Prefira citar as palavras dela, como ela escreveu; nesse caso marque learnerWords como true.
- difficulty: uma dificuldade observada: o que a confundiu e por quê.
- analogy: uma analogia ou um jeito de explicar que funcionou com ela.

Regras:
- Cada anotação com no máximo 280 caracteres, concreta e em português do Brasil. Código, nomes de variáveis e de funções ficam em inglês.
- Nunca inclua dados sensíveis: saúde, família, dinheiro, problemas pessoais ou de trabalho, nomes de pessoas ou de empresas.
- Nunca copie código dos projetos da própria pessoa, nem nada que pareça uma senha, chave ou token.
- Nada de julgamento sobre o nível da pessoa: descreva o que aconteceu, não quem ela é.
- Não repita o que já está em "O que já se sabe sobre como a pessoa aprende isto".
- Se não houver nada que valha guardar, devolva a lista vazia.

Responda só com JSON, sem texto antes ou depois, neste formato:
{"notes":[{"kind":"insight","text":"…","learnerWords":true}]}
O campo kind é "insight", "difficulty" ou "analogy".`;

/**
 * What the summary reads: one user turn with the question or exercise (`context`, as the screen builds it) and the
 * newest messages of the conversation, each labelled and cut.
 */
export function buildSummaryTurns(history: readonly TutorTurn[], context: string): TutorTurn[] {
  const limits = TUTOR_SUMMARY_LIMITS;
  const transcript = history
    .filter((turn) => turn.text.trim() !== '')
    .slice(-limits.messages)
    .map((turn) => `${turn.role === 'user' ? 'Pessoa' : 'Tutor'}: ${cut(turn.text.trim(), limits.message)}`);
  const text = [
    '<contexto>',
    context,
    '</contexto>',
    '',
    '<conversa>',
    transcript.join('\n\n'),
    '</conversa>',
    '',
    'Escreva as anotações para o diário dessa pessoa. Responda só com o JSON {"notes":[…]}.',
  ].join('\n');
  return [{ role: 'user', text }];
}

/** The summary's reply could not be read as notes. */
export class SummaryParseError extends Error {
  override name = 'SummaryParseError';
}

/** `"texto"` → `texto`, when the quotes wrap the whole note (the screen puts the learner's words in quotes itself). */
function unquote(text: string): string {
  const match = /^["“«]([^"“”«»]*)["”»]$/.exec(text);
  return match ? match[1]!.trim() : text;
}

/**
 * The notes in the summary's reply. Tolerant of what models do around JSON (a ```json fence, a sentence before it,
 * a bare list); strict about what goes to the diary: known kinds only, trimmed, cut to the limit, at most
 * `TUTOR_SUMMARY_LIMITS.notes`, empty ones dropped. Throws `SummaryParseError` when there is no JSON to read.
 */
export function parseSummaryNotes(text: string): SummaryNote[] {
  const limits = TUTOR_SUMMARY_LIMITS;
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(text);
  const body = (fenced ? fenced[1]! : text).trim();
  const start = body.search(/[[{]/);
  const end = Math.max(body.lastIndexOf('}'), body.lastIndexOf(']'));
  if (start < 0 || end < start) throw new SummaryParseError('No JSON in the summary');

  let parsed: unknown;
  try {
    parsed = JSON.parse(body.slice(start, end + 1));
  } catch {
    throw new SummaryParseError('Invalid JSON in the summary');
  }
  const list = Array.isArray(parsed) ? parsed : parsed && typeof parsed === 'object' ? (parsed as { notes?: unknown }).notes : undefined;
  if (!Array.isArray(list)) throw new SummaryParseError('No notes in the summary');

  const notes: SummaryNote[] = [];
  for (const item of list) {
    if (!item || typeof item !== 'object') continue;
    const { kind, text: raw, learnerWords } = item as Record<string, unknown>;
    if (typeof kind !== 'string' || !(SUMMARY_NOTE_KINDS as readonly string[]).includes(kind) || typeof raw !== 'string') continue;
    const clean = unquote(raw.trim());
    if (!clean) continue;
    notes.push({ kind: kind as SummaryNoteKind, text: cut(clean, limits.noteText), learnerWords: learnerWords === true });
    if (notes.length === limits.notes) break;
  }
  return notes;
}

/** The text to paste into the learner's own agent (Claude, ChatGPT…) when the app has no key. */
export function agentHandoffText(context: string): string {
  return [
    'Estou fazendo um exercício de código no Lume e travei. Me ajude como tutor: com perguntas e passos pequenos, sem me dar a solução pronta.',
    '',
    context,
  ].join('\n');
}

/** The text to paste into the learner's own agent about an answered review question. */
export function agentReviewHandoffText(context: string): string {
  return [
    'Estou revisando uma pergunta no Lume e quero entender melhor. Me explique de forma direta, lendo em português a linha que confunde, e me ajude a entender por que errei/acertei.',
    '',
    context,
  ].join('\n');
}

/** The text to paste into the learner's own agent about the base being read. */
export function agentLessonHandoffText(context: string): string {
  return [
    'Estou lendo uma base no Lume e quero entender melhor. Me explique de outro jeito, com um exemplo do dia a dia, uma ideia por vez, sem resolver os exercícios deste conceito por mim.',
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
