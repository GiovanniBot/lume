import { describe, expect, it } from 'vitest';
import type { RunResult } from './exercise-protocol';
import { DONT_KNOW } from './review-flow';
import {
  agentAskText,
  agentHandoffText,
  agentLessonHandoffText,
  agentReviewHandoffText,
  buildLessonTutorContext,
  buildReviewTutorContext,
  buildTutorContext,
  buildSummaryTurns,
  buildTutorTurns,
  contextualMessage,
  parseSummaryNotes,
  SummaryParseError,
  TUTOR_CONTEXT_LIMITS,
  TUTOR_HISTORY_SENT,
  TUTOR_LESSON_SYSTEM_PROMPT,
  TUTOR_REVIEW_SYSTEM_PROMPT,
  TUTOR_SUMMARY_LIMITS,
  TUTOR_SUMMARY_SYSTEM_PROMPT,
  TUTOR_SYSTEM_PROMPT,
  type LessonTutorContextInput,
  type TutorJournalNote,
  type ReviewTutorContextInput,
  type TutorContextInput,
  type TutorTurn,
} from './tutor';

const exercise: TutorContextInput['exercise'] = {
  title: 'Total do carrinho',
  prompt: 'Escreva `cartTotal(items)`.',
  tests: [
    { name: 'soma um item', code: 'expect(cartTotal([{ price: 2, quantity: 3 }])).toBe(6);' },
    { name: 'carrinho vazio', code: 'expect(cartTotal([])).toBe(0);' },
  ],
  hints: ['Primeira dica', 'Segunda dica', 'Terceira dica'],
};

const result: RunResult = {
  status: 'done',
  error: null,
  tests: [
    { name: 'soma um item', passed: false, message: 'Esperava 6, recebeu 1' },
    { name: 'carrinho vazio', passed: true, message: null },
  ],
  logs: [{ level: 'log', text: 'itens: 1' }],
  logsTruncated: false,
  durationMs: 3,
};

describe('buildTutorContext', () => {
  it('has the exercise, the tests, the code and the last run', () => {
    const context = buildTutorContext({ exercise, hintsShown: 0, code: 'function cartTotal(items) {}', result });
    expect(context).toContain('# Exercício: Total do carrinho');
    expect(context).toContain('Escreva `cartTotal(items)`.');
    expect(context).toContain('1. soma um item');
    expect(context).toContain('expect(cartTotal([])).toBe(0);');
    expect(context).toContain('function cartTotal(items) {}');
    expect(context).toContain('- falhou: soma um item — Esperava 6, recebeu 1');
    expect(context).toContain('- passou: carrinho vazio');
    expect(context).toContain('Console:\nitens: 1');
  });

  it('sends only the hints already revealed', () => {
    const none = buildTutorContext({ exercise, hintsShown: 0, code: '', result: null });
    expect(none).not.toContain('Dicas');
    expect(none).not.toContain('Primeira dica');
    const two = buildTutorContext({ exercise, hintsShown: 2, code: '', result: null });
    expect(two).toContain('1. Primeira dica\n2. Segunda dica');
    expect(two).not.toContain('Terceira dica');
  });

  it('says when nothing ran yet and when the editor is empty', () => {
    const context = buildTutorContext({ exercise, hintsShown: 0, code: '  ', result: null });
    expect(context).toContain('## Código no editor agora\n(vazio)');
    expect(context).toContain('Ainda não rodou os testes.');
  });

  it('truncates long code, failure messages and console output', () => {
    const longCode = `// start\n${'x'.repeat(TUTOR_CONTEXT_LIMITS.code * 2)}`;
    const noisy: RunResult = {
      ...result,
      status: 'syntax-error',
      error: `Erro de sintaxe ${'e'.repeat(2000)}`,
      tests: [{ name: 'soma um item', passed: false, message: 'm'.repeat(2000) }],
      logs: Array.from({ length: 80 }, (_, index) => ({ level: 'log' as const, text: `linha ${index} ${'z'.repeat(400)}` })),
      logsTruncated: true,
    };
    const context = buildTutorContext({ exercise, hintsShown: 0, code: longCode, result: noisy });
    expect(context.length).toBeLessThan(TUTOR_CONTEXT_LIMITS.code + 12000);
    expect(context).toContain('// start');
    expect(context).toContain('…');
    expect(context).toContain('(linhas anteriores cortadas)');
    expect(context).toContain('linha 79');
    expect(context).not.toContain('linha 59 ');
    expect(context).not.toContain('m'.repeat(400));
    expect(context).toContain('Erro antes dos testes: Erro de sintaxe');
  });

  it('adds a short note about the person when the profile has one', () => {
    const context = buildTutorContext({
      exercise,
      hintsShown: 0,
      code: '',
      result: null,
      profile: { displayName: 'Ana Souza', interests: ['futebol', 'cozinha'], learningProfile: 'Aprende melhor com exemplos.' + 'a'.repeat(2000) },
    });
    expect(context).toContain('Nome: Ana');
    expect(context).not.toContain('Souza');
    expect(context).toContain('Interesses: futebol, cozinha');
    expect(context).toMatch(/Como aprende: Aprende melhor com exemplos\.a+…/);
    expect(buildTutorContext({ exercise, hintsShown: 0, code: '', result: null, profile: { displayName: '', interests: [], learningProfile: '' } })).not.toContain(
      'Sobre a pessoa',
    );
  });
});

describe('buildTutorTurns', () => {
  it('puts the context only in the new message and keeps earlier turns as typed', () => {
    const history: TutorTurn[] = [
      { role: 'user', text: 'oi' },
      { role: 'assistant', text: 'Olá! Onde travou?' },
    ];
    const turns = buildTutorTurns(history, 'Por que este teste falha?', 'CONTEXTO');
    expect(turns).toHaveLength(3);
    expect(turns.slice(0, 2)).toEqual(history);
    expect(turns[2]!.role).toBe('user');
    expect(turns[2]!.text).toContain('<estado_do_exercicio>\nCONTEXTO\n</estado_do_exercicio>');
    expect(turns[2]!.text).toMatch(/Por que este teste falha\?$/);
  });

  it('sends at most the newest messages, starting with the learner, with alternating roles', () => {
    const history: TutorTurn[] = Array.from({ length: 50 }, (_, index) => ({
      role: index % 2 === 0 ? 'user' : 'assistant',
      text: `m${index}`,
    }));
    const turns = buildTutorTurns(history, 'nova', 'C');
    expect(turns.length).toBeLessThanOrEqual(TUTOR_HISTORY_SENT);
    expect(turns[0]!.role).toBe('user');
    turns.forEach((turn, index) => index > 0 && expect(turn.role).not.toBe(turns[index - 1]!.role));
    expect(turns.at(-2)!.text).toBe('m49');
  });

  it('joins a message left without an answer (an error) with the next one', () => {
    const turns = buildTutorTurns([{ role: 'user', text: 'primeira' }, { role: 'assistant', text: '' }], 'segunda', 'C');
    expect(turns).toHaveLength(1);
    expect(turns[0]!.text).toMatch(/^primeira\n\n<estado_do_exercicio>/);
  });

  it('keeps the exercise tag by default and wraps a review question in its own', () => {
    expect(contextualMessage('C', 'oi')).toBe('<estado_do_exercicio>\nC\n</estado_do_exercicio>\n\nMensagem da pessoa:\noi');
    expect(contextualMessage('C', 'oi', 'estado_do_exercicio')).toBe(contextualMessage('C', 'oi'));
    expect(buildTutorTurns([], 'oi', 'C')).toEqual(buildTutorTurns([], 'oi', 'C', 'estado_do_exercicio'));
    const [turn] = buildTutorTurns([], 'oi', 'C', 'estado_da_pergunta');
    expect(turn!.text).toBe('<estado_da_pergunta>\nC\n</estado_da_pergunta>\n\nMensagem da pessoa:\noi');
  });

  it('does not copy the history objects', () => {
    const history: TutorTurn[] = [{ role: 'user', text: 'a' }];
    buildTutorTurns(history, 'b', 'C');
    expect(history).toEqual([{ role: 'user', text: 'a' }]);
  });
});

describe('tutor prompt', () => {
  it('forbids the solution and stays stable', () => {
    expect(TUTOR_SYSTEM_PROMPT).toContain('Nunca escreva a solução');
    expect(TUTOR_SYSTEM_PROMPT).toContain('no máximo umas 3 linhas');
    expect(TUTOR_SYSTEM_PROMPT).not.toMatch(/\$\{|Date|\d{4}-\d{2}-\d{2}/);
  });

  it('builds the text for the learner’s own agent', () => {
    expect(agentHandoffText('CTX')).toMatch(/sem me dar a solução pronta\.\n\nCTX$/);
  });

  it('asks a connected agent for help with the exercise by its title', () => {
    const text = agentAskText('Soma de pares');
    expect(text).toContain('exercício que estou fazendo no Lume ("Soma de pares")');
    expect(text).toContain('listar_exercicios');
  });
});

describe('buildReviewTutorContext', () => {
  const review: ReviewTutorContextInput = {
    question: {
      prompt: 'O que este código mostra no console?',
      code: 'const parents = { b: "a" };\nconsole.log(parents.b);',
      correctAnswer: 'a',
      explanation: 'O valor da chave `b` é "a".',
    },
    conceptTitle: 'Objetos',
    trackTitle: 'JavaScript',
    options: ['b', 'a', 'undefined'],
    chosen: 0,
  };

  it('has the question, the options as shown, the choice, the right answer and the explanation', () => {
    const context = buildReviewTutorContext(review);
    expect(context).toContain('# Pergunta de revisão (JavaScript · Objetos)');
    expect(context).toContain('O que este código mostra no console?');
    expect(context).toContain('```js\nconst parents = { b: "a" };\nconsole.log(parents.b);\n```');
    expect(context).toContain('## Alternativas\n1. b\n2. a\n3. undefined');
    expect(context).toContain('Escolheu a 1: b (errou)');
    expect(context).toContain('Resposta certa: a');
    expect(context).toContain('## Explicação do app\nO valor da chave `b` é "a".');
    expect(context).not.toContain('Sobre a pessoa');
  });

  it('says when the choice was right and leaves out a missing code block', () => {
    const context = buildReviewTutorContext({ ...review, chosen: 1, question: { ...review.question, code: null } });
    expect(context).toContain('Escolheu a 2: a (acertou)');
    expect(context).not.toContain('```');
  });

  it('says "Não sei" instead of a choice when the person did not know', () => {
    const context = buildReviewTutorContext({ ...review, chosen: DONT_KNOW });
    expect(context).toContain('## Resposta da pessoa\nRespondeu: Não sei (ainda não estudou)\nResposta certa: a');
    expect(context).not.toContain('Escolheu');
    expect(TUTOR_REVIEW_SYSTEM_PROMPT).toContain('Se ela respondeu "Não sei"');
  });

  it('truncates long text and adds the same note about the person as the exercise', () => {
    const profile = { displayName: 'Ana Souza', interests: ['futebol'], learningProfile: 'Com exemplos.' };
    const context = buildReviewTutorContext({
      ...review,
      question: { ...review.question, code: 'x'.repeat(TUTOR_CONTEXT_LIMITS.code * 2), explanation: 'e'.repeat(TUTOR_CONTEXT_LIMITS.explanation * 2) },
      options: ['o'.repeat(TUTOR_CONTEXT_LIMITS.option * 2), 'a'],
      profile,
    });
    expect(context).not.toContain('x'.repeat(TUTOR_CONTEXT_LIMITS.code));
    expect(context).not.toContain('e'.repeat(TUTOR_CONTEXT_LIMITS.explanation));
    expect(context).not.toContain('o'.repeat(TUTOR_CONTEXT_LIMITS.option));
    const exercisePart = buildTutorContext({ exercise, hintsShown: 0, code: '', result: null, profile });
    expect(context.endsWith(exercisePart.slice(exercisePart.indexOf('\n\n## Sobre a pessoa')))).toBe(true);
  });
});

describe('review tutor prompt', () => {
  it('explains directly, may explain the answer and stays stable', () => {
    expect(TUTOR_REVIEW_SYSTEM_PROMPT).toContain('Ela já respondeu');
    expect(TUTOR_REVIEW_SYSTEM_PROMPT).toContain('Não traduza linhas');
    expect(TUTOR_REVIEW_SYSTEM_PROMPT).toContain('Não use HTML');
    expect(TUTOR_REVIEW_SYSTEM_PROMPT).not.toMatch(/\$\{|Date|\d{4}-\d{2}-\d{2}/);
  });

  it('builds the text for the learner’s own agent', () => {
    const text = agentReviewHandoffText('CTX');
    expect(text).toMatch(/^Estou revisando uma pergunta no Lume/);
    expect(text).toMatch(/por que errei\/acertei\.\n\nCTX$/);
  });
});

describe('diary notes in the tutor context', () => {
  const journal: TutorJournalNote[] = [
    { kind: 'analogy', text: 'A fila do caixa explicou bem o `shift()`.', learnerWords: false },
    { kind: 'insight', text: '"o map devolve uma lista nova"', learnerWords: true },
    { kind: 'difficulty', text: '  ', learnerWords: false },
  ];
  const review: ReviewTutorContextInput = {
    question: { prompt: 'P?', code: null, correctAnswer: 'a', explanation: 'E.' },
    conceptTitle: 'Arrays',
    trackTitle: 'JavaScript',
    options: ['a', 'b'],
    chosen: 0,
  };

  it('adds what is known about how the person learns, last, marking their own words', () => {
    const context = buildTutorContext({ exercise, hintsShown: 0, code: '', result: null, journal });
    expect(context).toMatch(
      /\n\n## O que já se sabe sobre como a pessoa aprende isto\n- Analogia que funcionou: A fila do caixa explicou bem o `shift\(\)`\.\n- Entendeu: "o map devolve uma lista nova" \(palavras da pessoa\)$/,
    );
    expect(context).not.toContain('Dificuldade');
    const reviewContext = buildReviewTutorContext({ ...review, journal });
    expect(reviewContext.endsWith(context.slice(context.indexOf('\n\n## O que já se sabe')))).toBe(true);
  });

  it('keeps the context byte for byte without notes', () => {
    const base = { exercise, hintsShown: 1, code: 'x', result };
    expect(buildTutorContext({ ...base, journal: [] })).toBe(buildTutorContext(base));
    expect(buildReviewTutorContext({ ...review, journal: [] })).toBe(buildReviewTutorContext(review));
    expect(buildTutorContext(base)).not.toContain('O que já se sabe');
  });

  it('sends only the newest notes, each cut', () => {
    const many = Array.from({ length: 9 }, (_, index) => ({ kind: 'insight' as const, text: `nota ${index} ${'n'.repeat(1000)}`, learnerWords: false }));
    const context = buildTutorContext({ exercise, hintsShown: 0, code: '', result: null, journal: many });
    expect(context).toContain('nota 0');
    expect(context).toContain(`nota ${TUTOR_CONTEXT_LIMITS.journalEntries - 1}`);
    expect(context).not.toContain(`nota ${TUTOR_CONTEXT_LIMITS.journalEntries}`);
    expect(context).not.toContain('n'.repeat(TUTOR_CONTEXT_LIMITS.journalEntry));
  });

  it('tells both tutors to use the notes', () => {
    for (const prompt of [TUTOR_SYSTEM_PROMPT, TUTOR_REVIEW_SYSTEM_PROMPT]) {
      expect(prompt).toContain('O que já se sabe sobre como a pessoa aprende isto');
      expect(prompt).toContain('reaproveite as analogias que funcionaram');
    }
  });
});

describe('buildLessonTutorContext', () => {
  const lesson: LessonTutorContextInput = {
    lesson: {
      title: 'Closures: a função que lembra',
      body: ['Uma função lembra de onde nasceu.', '', '```js', 'const greet = createGreeter("Ana");', '```', '', '```mermaid', 'flowchart LR', '  accDescr: createGreeter devolve greet.', '  A --> B', '```', '', 'Fim.'].join('\n'),
    },
    conceptTitle: 'Closures',
    trackTitle: 'JavaScript',
    exercises: [{ title: 'Contador de cliques', prompt: 'Escreva `createCounter()`.' }],
    notes: [
      { quote: 'Uma função  lembra\nde onde nasceu.', comment: 'Isso é tipo uma mochila?' },
      { quote: 'Fim.', comment: null },
    ],
  };

  it('has the base (a diagram as its sentence), the exercises not to solve and the kept passages with comments', () => {
    expect(buildLessonTutorContext(lesson)).toBe(
      [
        '# Base: Closures: a função que lembra (JavaScript · Closures)',
        '',
        'Uma função lembra de onde nasceu.',
        '',
        '```js',
        'const greet = createGreeter("Ana");',
        '```',
        '',
        '[Diagrama: createGreeter devolve greet.]',
        '',
        'Fim.',
        '',
        '## Exercícios deste conceito (não resolva por ela)',
        '1. Contador de cliques',
        'Escreva `createCounter()`.',
        '',
        '## Trechos que a pessoa guardou',
        '- "Uma função lembra de onde nasceu." — comentário dela: Isso é tipo uma mochila?',
        '- "Fim."',
      ].join('\n'),
    );
  });

  it('leaves out empty sections and caps the exercises, the notes and long text', () => {
    const bare = buildLessonTutorContext({ ...lesson, conceptTitle: '', trackTitle: '', exercises: [], notes: [] });
    expect(bare.split('\n')[0]).toBe('# Base: Closures: a função que lembra');
    expect(bare).not.toContain('## Exercícios');
    expect(bare).not.toContain('## Trechos');
    const limits = TUTOR_CONTEXT_LIMITS;
    const many = buildLessonTutorContext({
      ...lesson,
      lesson: { ...lesson.lesson, body: 'b'.repeat(limits.lessonBody * 2) },
      exercises: Array.from({ length: 9 }, (_, index) => ({ title: `Exercício ${index}`, prompt: 'p'.repeat(limits.lessonExercisePrompt * 2) })),
      notes: Array.from({ length: 12 }, (_, index) => ({ quote: `trecho ${index} ${'q'.repeat(limits.noteQuote)}`, comment: 'c'.repeat(limits.noteComment * 2) })),
    });
    expect(many).not.toContain('b'.repeat(limits.lessonBody));
    expect(many).toContain(`Exercício ${limits.lessonExercises - 1}`);
    expect(many).not.toContain(`Exercício ${limits.lessonExercises}`);
    expect(many).not.toContain('p'.repeat(limits.lessonExercisePrompt));
    expect(many).toContain(`trecho ${limits.lessonNotes - 1}`);
    expect(many).not.toContain(`trecho ${limits.lessonNotes} `);
    expect(many).not.toContain('q'.repeat(limits.noteQuote));
    expect(many).not.toContain('c'.repeat(limits.noteComment));
  });

  it('ends with the same note about the person and diary notes as the other tutors', () => {
    const profile = { displayName: 'Ana Souza', interests: ['futebol'], learningProfile: 'Com exemplos.' };
    const journal: TutorJournalNote[] = [{ kind: 'analogy', text: 'A mochila funcionou.', learnerWords: false }];
    const context = buildLessonTutorContext({ ...lesson, profile, journal });
    const exercisePart = buildTutorContext({ exercise, hintsShown: 0, code: '', result: null, profile, journal });
    expect(context.endsWith(exercisePart.slice(exercisePart.indexOf('\n\n## Sobre a pessoa')))).toBe(true);
    expect(buildLessonTutorContext({ ...lesson, journal: [] })).toBe(buildLessonTutorContext(lesson));
  });

  it('goes in its own tag', () => {
    const turns = buildTutorTurns([], 'Não entendi.', 'CTX', 'estado_da_base');
    expect(turns).toEqual([{ role: 'user', text: '<estado_da_base>\nCTX\n</estado_da_base>\n\nMensagem da pessoa:\nNão entendi.' }]);
  });
});

describe('lesson tutor prompt', () => {
  it('explains another way, keeps clear of the exercises and stays stable', () => {
    expect(TUTOR_LESSON_SYSTEM_PROMPT).toContain('está lendo uma base');
    expect(TUTOR_LESSON_SYSTEM_PROMPT).toContain('ainda não fez os exercícios');
    expect(TUTOR_LESSON_SYSTEM_PROMPT).toContain('Explique de um jeito diferente da base');
    expect(TUTOR_LESSON_SYSTEM_PROMPT).toContain('Nunca escreva a solução dos exercícios deste conceito');
    expect(TUTOR_LESSON_SYSTEM_PROMPT).toContain('Não traduza linhas');
    expect(TUTOR_LESSON_SYSTEM_PROMPT).toContain('com as próprias palavras');
    expect(TUTOR_LESSON_SYSTEM_PROMPT).toContain('reaproveite as analogias que funcionaram');
    expect(TUTOR_LESSON_SYSTEM_PROMPT).toContain('Não use HTML');
    expect(TUTOR_LESSON_SYSTEM_PROMPT).not.toMatch(/\$\{|Date|\d{4}-\d{2}-\d{2}/);
  });

  it('builds the text for the learner’s own agent', () => {
    const text = agentLessonHandoffText('CTX');
    expect(text).toMatch(/^Estou lendo uma base no Lume e quero entender melhor/);
    expect(text).toMatch(/\n\nCTX$/);
  });
});

describe('summary prompt', () => {
  it('asks for at most 3 short notes as JSON, without sensitive data, and stays stable', () => {
    expect(TUTOR_SUMMARY_SYSTEM_PROMPT).toContain('no máximo 3 anotações');
    expect(TUTOR_SUMMARY_SYSTEM_PROMPT).toContain('280 caracteres');
    expect(TUTOR_SUMMARY_SYSTEM_PROMPT).toContain('Nunca inclua dados sensíveis');
    expect(TUTOR_SUMMARY_SYSTEM_PROMPT).toContain('{"notes":[');
    expect(TUTOR_SUMMARY_SYSTEM_PROMPT).not.toMatch(/\$\{|Date|\d{4}-\d{2}-\d{2}/);
  });
});

describe('buildSummaryTurns', () => {
  it('sends one user turn with the context and the labelled conversation', () => {
    const turns = buildSummaryTurns(
      [
        { role: 'user', text: 'Não entendi o reduce' },
        { role: 'assistant', text: 'Pense num cofrinho.' },
        { role: 'assistant', text: '  ' },
      ],
      'CONTEXTO',
    );
    expect(turns).toHaveLength(1);
    expect(turns[0]!.role).toBe('user');
    expect(turns[0]!.text).toContain('<contexto>\nCONTEXTO\n</contexto>');
    expect(turns[0]!.text).toContain('<conversa>\nPessoa: Não entendi o reduce\n\nTutor: Pense num cofrinho.\n</conversa>');
    expect(turns[0]!.text).toMatch(/\{"notes":\[…\]\}\.$/);
  });

  it('reads only the newest messages, each cut', () => {
    const history = Array.from({ length: 50 }, (_, index) => ({
      role: index % 2 === 0 ? ('user' as const) : ('assistant' as const),
      text: `m${index} ${'z'.repeat(3000)}`,
    }));
    const [turn] = buildSummaryTurns(history, 'C');
    expect(turn!.text).toContain('m49');
    expect(turn!.text).toContain(`m${50 - TUTOR_SUMMARY_LIMITS.messages}`);
    expect(turn!.text).not.toContain(`m${49 - TUTOR_SUMMARY_LIMITS.messages} `);
    expect(turn!.text).not.toContain('z'.repeat(TUTOR_SUMMARY_LIMITS.message));
  });
});

describe('parseSummaryNotes', () => {
  it('reads the notes', () => {
    expect(
      parseSummaryNotes(
        '{"notes":[{"kind":"insight","text":"o map devolve uma lista nova","learnerWords":true},{"kind":"analogy","text":"A fila do caixa.","learnerWords":false}]}',
      ),
    ).toEqual([
      { kind: 'insight', text: 'o map devolve uma lista nova', learnerWords: true },
      { kind: 'analogy', text: 'A fila do caixa.', learnerWords: false },
    ]);
  });

  it('reads an empty list as nothing to keep', () => {
    expect(parseSummaryNotes('{"notes":[]}')).toEqual([]);
    expect(parseSummaryNotes('[]')).toEqual([]);
  });

  it('tolerates a fence, prose around the JSON and a bare list', () => {
    const note = { kind: 'difficulty', text: 'Confundiu `=` com `===`.', learnerWords: false };
    expect(parseSummaryNotes('```json\n{"notes":[' + JSON.stringify(note) + ']}\n```')).toEqual([note]);
    expect(parseSummaryNotes('Aqui estão as anotações:\n{"notes":[' + JSON.stringify(note) + ']}\nEspero que ajude.')).toEqual([note]);
    expect(parseSummaryNotes('[' + JSON.stringify(note) + ']')).toEqual([note]);
    expect(parseSummaryNotes('```\n[' + JSON.stringify(note) + ']\n```')).toEqual([note]);
  });

  it('drops unknown kinds, missing or empty text and anything that is not a note', () => {
    const notes = parseSummaryNotes(
      JSON.stringify({
        notes: [
          { kind: 'session', text: 'Sessão longa.' },
          { kind: 'humor', text: 'Estava cansada.' },
          { kind: 'insight', text: '   ' },
          { kind: 'insight' },
          'texto solto',
          null,
          { kind: 'analogy', text: '  Pense num cofrinho.  ', learnerWords: 'sim' },
        ],
      }),
    );
    expect(notes).toEqual([{ kind: 'analogy', text: 'Pense num cofrinho.', learnerWords: false }]);
  });

  it('keeps at most 3 notes, each cut to the limit, and unwraps quotes around the whole note', () => {
    const long = 'a'.repeat(TUTOR_SUMMARY_LIMITS.noteText * 2);
    const notes = parseSummaryNotes(
      JSON.stringify({
        notes: [
          { kind: 'insight', text: '“é uma lista nova”', learnerWords: true },
          { kind: 'insight', text: 'Leu "a" e "b" em voz alta.', learnerWords: false },
          { kind: 'difficulty', text: long },
          { kind: 'analogy', text: 'A quarta.' },
        ],
      }),
    );
    expect(notes).toHaveLength(TUTOR_SUMMARY_LIMITS.notes);
    expect(notes[0]!.text).toBe('é uma lista nova');
    expect(notes[1]!.text).toBe('Leu "a" e "b" em voz alta.');
    expect(notes[2]!.text).toHaveLength(TUTOR_SUMMARY_LIMITS.noteText);
    expect(notes[2]!.text.endsWith('…')).toBe(true);
  });

  it('reads notes that quote the learner with curly quotes inside the text', () => {
    const reply = '{"notes":[{"kind":"difficulty","text":"Disse “acho” mesmo sabendo a resposta; chamou a dimensão de “granularidade”.","learnerWords":false}]}';
    expect(parseSummaryNotes(reply)).toEqual([
      { kind: 'difficulty', text: 'Disse “acho” mesmo sabendo a resposta; chamou a dimensão de “granularidade”.', learnerWords: false },
    ]);
  });

  it('asks the summary for curly quotes inside the notes, so straight ones cannot break the JSON', () => {
    expect(TUTOR_SUMMARY_SYSTEM_PROMPT).toContain('nunca use aspas retas');
  });

  it('throws a SummaryParseError on garbage', () => {
    for (const garbage of ['', 'Não encontrei nada para anotar.', '{"notes": [', '{"notas":[]}', '"texto"', '{"notes":"nada"}']) {
      expect(() => parseSummaryNotes(garbage)).toThrow(SummaryParseError);
    }
  });
});
