import {
  COUNT_LIMITS,
  EXERCISE_STOCK_TARGET,
  JOURNAL_KINDS,
  LESSON_BODY_MIN,
  PATH_STOCK_TARGET,
  PERSONAL_CHAPTER,
  TEXT_LIMITS,
  TRACKS,
  conceptIdSchema,
  conceptInputSchema,
  exerciseInputSchema,
  journalEntryInputSchema,
  lessonInputSchema,
  profileUpdateSchema,
  questionInputSchema,
  trackSchema,
} from '@lume/core';
import { TRACK_CATALOG } from '@lume/core/catalog';
import { z } from 'zod';
import { AgentError, type Backend } from './backend';
import { formatIssues } from './errors';
import { formatConcepts, formatContext, formatExercises, formatLessons, formatQuestions, trackLabel } from './format';
import { TEACHING_INSTRUCTIONS } from './teaching';

/** At most this many questions per call (the database also caps creation per hour). */
export const MAX_QUESTIONS_PER_CALL = 20;
/** At most this many exercises per call (the database also caps creation per day). */
export const MAX_EXERCISES_PER_CALL = 10;

const createExercisesSchema = z.object({
  exercicios: z.array(exerciseInputSchema).min(1).max(MAX_EXERCISES_PER_CALL),
});
const listExercisesSchema = z.object({ conceito: conceptIdSchema.optional() });
const retireExerciseSchema = z.object({ exercicioId: z.string().min(1) });

/** `motivo` in Portuguese, as the agent writes it, becomes the lesson's `reason`. */
const LESSON_REASON_BY_MOTIVO = { caminho: 'path', reforco: 'reinforcement' } as const;
/** The tool's own fields; the lesson itself is then checked with the core schema. */
const createLessonSchema = z.strictObject({
  conceptId: z.unknown(),
  title: z.unknown(),
  body: z.unknown(),
  motivo: z.enum(['caminho', 'reforco']).default('caminho'),
});
const listLessonsSchema = z.object({ conceito: conceptIdSchema.optional() });
const retireLessonSchema = z.object({ licaoId: z.string().min(1) });

const createQuestionsSchema = z.object({
  perguntas: z.array(questionInputSchema).min(1).max(MAX_QUESTIONS_PER_CALL),
});
const listQuestionsSchema = z.object({ conceito: conceptIdSchema });
const retireSchema = z.object({ perguntaId: z.string().min(1) });
const updateProfileSchema = profileUpdateSchema
  .pick({ learningProfile: true, interests: true, studyTracks: true })
  .refine((value) => value.learningProfile !== undefined || value.interests !== undefined || value.studyTracks !== undefined, {
    message: 'Envie pelo menos um destes campos: learningProfile, interests, studyTracks.',
  });
const listConceptsSchema = z
  .object({ trilha: trackSchema.optional(), capitulo: z.string().trim().min(1).optional() })
  .refine((value) => value.capitulo === undefined || value.trilha !== undefined, {
    message: 'Para filtrar por capitulo, envie também a trilha (os ids de capítulo só valem dentro de uma trilha).',
    path: ['capitulo'],
  });

/** Catalog chapter ids of a track, plus the personal chapter, in map order. */
const chapterIds = (track: (typeof TRACKS)[number]) => [
  ...(TRACK_CATALOG.find((info) => info.id === track)?.chapters.map((chapter) => chapter.id) ?? []),
  PERSONAL_CHAPTER,
];

/**
 * What the agent sees in the tool list: the structure, with short descriptions. The precise rules
 * (lengths, distinct options, limits) are checked by the @lume/core schemas inside each handler,
 * so the agent gets every problem at once, in Portuguese, before anything leaves this machine.
 */
const questionShape = z.object({
  conceptId: z.string().describe('Id do conceito (de listar_conceitos), ex.: "js-closures".'),
  prompt: z.string().describe(`Enunciado, até ${TEXT_LIMITS.prompt} caracteres.`),
  code: z.string().nullish().describe(`Código opcional, em inglês, até 12 linhas e ${TEXT_LIMITS.code} caracteres.`),
  correctAnswer: z.string().describe('A única resposta certa, indiscutível.'),
  wrongAnswers: z
    .array(z.string())
    .describe(`De 8 a 10 erradas plausíveis (o Lume aceita de ${COUNT_LIMITS.wrongAnswersMin} a ${COUNT_LIMITS.wrongAnswersMax}).`),
  explanation: z.string().describe(`Por que a certa está certa e qual confusão desfaz, até ${TEXT_LIMITS.explanation} caracteres.`),
});

/**
 * An exercise as the agent writes it. There is deliberately no field for a solution: Lume never hands
 * out ready answers (and the core schema refuses unknown fields).
 */
const exerciseShape = z.object({
  conceptId: z.string().describe('Id do conceito (de listar_conceitos), ex.: "js-functions".'),
  title: z.string().describe(`Título curto do que a pessoa vai construir, até ${TEXT_LIMITS.exerciseTitle} caracteres.`),
  prompt: z
    .string()
    .describe(
      `Enunciado em português: o que a função faz, para que serve numa situação real e exemplos de entrada e saída. ` +
        `Texto simples; \`código\` e blocos com três crases são permitidos. Até ${TEXT_LIMITS.exercisePrompt} caracteres.`,
    ),
  starterCode: z
    .string()
    .optional()
    .describe(`Código inicial em inglês com a assinatura da função e um comentário onde escrever; nunca a solução. Até ${TEXT_LIMITS.starterCode} caracteres.`),
  tests: z
    .array(
      z.object({
        name: z.string().describe(`O comportamento esperado, em português, ex.: "soma dois números negativos". Até ${TEXT_LIMITS.exerciseTestName} caracteres.`),
        code: z
          .string()
          .describe(
            'Corpo de uma função async que recebe expect, ex.: "expect(sum(2, 3)).toBe(5);". expect tem toBe, toEqual, toBeTruthy, toBeFalsy, toContain, toHaveLength, toBeCloseTo, toThrow e .not.',
          ),
      }),
    )
    .describe(`De 3 a 8 testes, do caso simples aos casos de borda (o Lume aceita de ${COUNT_LIMITS.exerciseTestsMin} a ${COUNT_LIMITS.exerciseTestsMax}).`),
  hints: z
    .array(z.string())
    .optional()
    .describe(`Até ${COUNT_LIMITS.exerciseHintsMax} dicas, da mais leve à mais direta, que empurram sem entregar a resposta.`),
});

export interface ToolDefinition {
  name: string;
  title: string;
  description: string;
  inputShape: z.ZodRawShape;
  readOnly: boolean;
  run(args: unknown): Promise<string>;
}

function parse<T>(schema: z.ZodType<T>, args: unknown): T {
  const result = schema.safeParse(args ?? {});
  if (!result.success) throw new AgentError(`Entrada inválida. Corrija e chame de novo:\n${formatIssues(result.error)}`);
  return result.data;
}

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

export function createTools(backend: Backend): ToolDefinition[] {
  const local = backend.mode === 'local';
  const localPackNote = local
    ? ' Estão no arquivo de pacote: peça para a pessoa importar no app (Agente → Importar pacote). Importar de novo o mesmo arquivo só acrescenta o que é novo.'
    : ' Já aparecem nas revisões da pessoa.';

  return [
    {
      name: 'como_ensinar',
      title: 'Como ensinar no Lume',
      description:
        'Instruções de como ensinar e de como criar lições, perguntas e exercícios de código no Lume. Leia no começo de toda conversa de estudo, antes de ler_contexto.',
      inputShape: {},
      readOnly: true,
      run: async () => TEACHING_INSTRUCTIONS,
    },
    {
      name: 'ler_contexto',
      title: 'Ler o contexto da pessoa',
      description:
        'Perfil, interesses, trilhas que a pessoa escolheu estudar, conceitos em estudo com cor e próxima revisão, os próximos conceitos das trilhas escolhidas, últimos erros (com a alternativa errada escolhida), diário, ' +
        `o caminho (lições e exercícios prontos à frente, meta: ${PATH_STOCK_TARGET} conceitos, e o que preparar em seguida), os conceitos que pedem reforço, ` +
        `exercícios de código por conceito e quantos estão em aberto (meta: ${EXERCISE_STOCK_TARGET}), e limites. Chame antes de ensinar ou de criar perguntas.`,
      inputShape: {},
      readOnly: true,
      run: async () => formatContext(await backend.getContext(), backend.mode),
    },
    {
      name: 'listar_conceitos',
      title: 'Listar conceitos',
      description:
        'O mapa de conceitos (catálogo e pessoais), organizado em trilhas e capítulos. Sem filtro, mostra a visão geral: trilhas e capítulos com quantos conceitos têm. ' +
        'Com trilha (e, se quiser, capitulo), mostra cada conceito com id, resumo, profundidade, pré-requisitos e progresso. Use para achar o id certo antes de criar perguntas.',
      inputShape: {
        trilha: z.enum(TRACKS).optional().describe('Id da trilha, ex.: "js". Sem trilha, vem a visão geral.'),
        capitulo: z.string().optional().describe('Id do capítulo dentro da trilha (da visão geral), ex.: "closures". Exige trilha.'),
      },
      readOnly: true,
      run: async (args) => {
        const { trilha, capitulo } = parse(listConceptsSchema, args);
        if (trilha && capitulo && !chapterIds(trilha).includes(capitulo)) {
          throw new AgentError(
            `Capítulo desconhecido na trilha ${trackLabel(trilha)}: "${capitulo}". Capítulos dessa trilha: ${chapterIds(trilha).join(', ')}.`,
          );
        }
        return formatConcepts(await backend.listConcepts(), backend.mode, { track: trilha, chapter: capitulo });
      },
    },
    {
      name: 'listar_perguntas',
      title: 'Listar perguntas de um conceito',
      description:
        'As perguntas ativas de um conceito, completas e com id. Use antes de criar novas (para não repetir) e para escolher o que aposentar.',
      inputShape: { conceito: z.string().describe('Id do conceito, ex.: "js-closures".') },
      readOnly: true,
      run: async (args) => {
        const { conceito } = parse(listQuestionsSchema, args);
        return formatQuestions(conceito, await backend.listQuestions(conceito));
      },
    },
    {
      name: 'criar_perguntas',
      title: 'Criar perguntas de revisão',
      description:
        'Salva perguntas de múltipla escolha para a revisão diária (no fim da sessão ou quando a pessoa pedir; 2 a 4 por conceito). ' +
        'Regras: testa entendimento, não memória; uma única resposta certa e indiscutível; 8 a 10 erradas plausíveis, de tamanho e estilo parecidos; ' +
        'código em inglês, até 12 linhas, com a saída conferida antes de salvar; explicação direta, que lê em português a linha que decide a resposta. Tudo ou nada: um erro recusa a chamada inteira.',
      inputShape: {
        perguntas: z.array(questionShape).describe(`De 1 a ${MAX_QUESTIONS_PER_CALL} perguntas.`),
      },
      readOnly: false,
      run: async (args) => {
        const { perguntas } = parse(createQuestionsSchema, args);
        const ids = await backend.createQuestions(perguntas);
        return `${plural(ids.length, 'pergunta criada', 'perguntas criadas')}.${localPackNote}\nIds: ${ids.join(', ')}`;
      },
    },
    {
      name: 'aposentar_pergunta',
      title: 'Aposentar uma pergunta',
      description:
        'Tira uma pergunta da revisão (fácil demais, repetida ou com defeito). Use antes de criar mais num conceito que já tem muitas.',
      inputShape: { perguntaId: z.string().describe('Id da pergunta (de listar_perguntas).') },
      readOnly: false,
      run: async (args) => {
        const { perguntaId } = parse(retireSchema, args);
        await backend.retireQuestion(perguntaId);
        return local
          ? 'Pergunta removida do arquivo de pacote. Se a pessoa já tinha importado esse pacote, a pergunta continua no app até ela apagar os dados ou importar num aparelho novo.'
          : 'Pergunta aposentada: não aparece mais nas revisões.';
      },
    },
    {
      name: 'listar_licoes',
      title: 'Listar lições',
      description:
        'As lições (bases) ativas, de um conceito ou todas, com id, motivo (caminho ou reforço), data e se a pessoa já leu. ' +
        'O texto completo vem só quando você pede um conceito. Use antes de reescrever uma base, para não repetir o mesmo ângulo.',
      inputShape: { conceito: z.string().optional().describe('Id do conceito, ex.: "js-closures". Sem conceito, lista todas (sem o texto).') },
      readOnly: true,
      run: async (args) => {
        const { conceito } = parse(listLessonsSchema, args);
        return formatLessons(conceito, await backend.listLessons(conceito), backend.mode);
      },
    },
    {
      name: 'criar_licao',
      title: 'Criar a lição (base) de um conceito',
      description:
        'Salva a base de um conceito, que a pessoa lê no caminho antes dos exercícios dele. Cada conceito tem uma lição ativa: criar outra substitui a anterior (e o conceito volta como passo a fazer). ' +
        'Uma ideia só, 200 a 450 palavras, em texto corrido: para que serve, um exemplo curto explicado logo abaixo dele (lendo em português só a linha que costuma travar), e uma frase final que leva ao exercício. ' +
        'Marcação: parágrafos separados por linha em branco, "## Subtítulo", `código`, blocos com três crases, listas com "- " e **negrito**; sem HTML, imagens nem links; no máximo um diagrama pequeno (bloco ```mermaid, flowchart ou sequenceDiagram, com uma linha "accDescr: <frase>"), só quando o conceito é um fluxo difícil de dizer em frases. ' +
        'Nunca a solução do exercício do par. Logo depois, crie pelo menos um exercício do mesmo conceito com criar_exercicio.',
      inputShape: {
        conceptId: z.string().describe('Id do conceito (de listar_conceitos), ex.: "js-closures".'),
        title: z.string().describe(`Título curto da base, até ${TEXT_LIMITS.lessonTitle} caracteres.`),
        body: z.string().describe(`O texto da base, de ${LESSON_BODY_MIN} a ${TEXT_LIMITS.lessonBody} caracteres (mire em 300 a 600 palavras).`),
        motivo: z
          .enum(['caminho', 'reforco'])
          .optional()
          .describe('"caminho" (padrão): a base do próximo conceito. "reforco": uma base que mira a confusão de um conceito que a pessoa está errando.'),
      },
      readOnly: false,
      run: async (args) => {
        const { motivo, ...fields } = parse(createLessonSchema, args);
        const lesson = parse(lessonInputSchema, { ...fields, reason: LESSON_REASON_BY_MOTIVO[motivo] });
        const id = await backend.createLesson(lesson);
        const where = local
          ? ' Está no arquivo de pacote: peça para a pessoa importar no app (Agente → Importar pacote).'
          : ' Já aparece para a pessoa no caminho; se o conceito tinha outra lição, ela foi aposentada.';
        return `Lição criada.${where} Agora crie pelo menos um exercício do mesmo conceito com criar_exercicio.
Id: ${id}`;
      },
    },
    {
      name: 'aposentar_licao',
      title: 'Aposentar uma lição',
      description: 'Tira uma lição do caminho da pessoa (com defeito ou de um conceito que saiu do foco). Para reescrever uma base, basta criar outra com criar_licao.',
      inputShape: { licaoId: z.string().describe('Id da lição (de listar_licoes).') },
      readOnly: false,
      run: async (args) => {
        const { licaoId } = parse(retireLessonSchema, args);
        await backend.retireLesson(licaoId);
        return local
          ? 'Lição removida do arquivo de pacote. Se a pessoa já tinha importado esse pacote, ela continua no app.'
          : 'Lição aposentada: não aparece mais no caminho.';
      },
    },
    {
      name: 'listar_exercicios',
      title: 'Listar exercícios de código',
      description:
        'Os exercícios de código ativos (de um conceito, ou todos), completos e com id, e como a pessoa foi em cada um: resolvido, em andamento ' +
        '(quantas execuções, quantos testes passaram na última) ou não começado, mais o último código dela quando ainda não resolveu. ' +
        'Use para adaptar o ensino, para não repetir exercícios e para escolher o que aposentar. ' +
        'Quando a pessoa disser que travou "no exercício que está fazendo", é o não resolvido com a execução mais recente (ou, se nenhum rodou, o que tem código salvo); a lista aponta qual é.',
      inputShape: { conceito: z.string().optional().describe('Id do conceito, ex.: "js-functions". Sem conceito, lista todos.') },
      readOnly: true,
      run: async (args) => {
        const { conceito } = parse(listExercisesSchema, args);
        return formatExercises(conceito, await backend.listExercises(conceito), backend.mode);
      },
    },
    {
      name: 'criar_exercicio',
      title: 'Criar exercícios de código',
      description:
        'Salva um ou mais exercícios de código em JavaScript para a pessoa resolver no editor do Lume; os testes rodam no navegador dela. ' +
        `Mantenha uns ${EXERCISE_STOCK_TARGET} exercícios em aberto (não resolvidos) prontos: no caminho, cada conceito tem a sua lição (criar_licao) e pelo menos um exercício, uns ${PATH_STOCK_TARGET} conceitos à frente; ` +
        'não prepare uma trilha inteira de uma vez, porque os resultados mudam o que vem depois. ' +
        'Regras: tarefa pequena com um só objetivo, ligada a um uso real; código inicial com a assinatura da função; 3 a 8 testes do simples aos casos de borda, ' +
        'com nomes em português que explicam o comportamento esperado; dicas que empurram sem entregar a resposta; código em inglês. ' +
        'Nunca inclua a solução em lugar nenhum (nem no enunciado, nem no código inicial, nem nas dicas). Tudo ou nada: um erro recusa a chamada inteira.',
      inputShape: {
        exercicios: z.array(exerciseShape).describe(`De 1 a ${MAX_EXERCISES_PER_CALL} exercícios.`),
      },
      readOnly: false,
      run: async (args) => {
        const { exercicios } = parse(createExercisesSchema, args);
        const ids = await backend.createExercises(exercicios);
        const where = local
          ? ' Estão no arquivo de pacote: peça para a pessoa importar no app (Agente → Importar pacote).'
          : ' Já aparecem para a pessoa no conceito e na tela Hoje.';
        return `${plural(ids.length, 'exercício criado', 'exercícios criados')}.${where}\nIds: ${ids.join(', ')}`;
      },
    },
    {
      name: 'aposentar_exercicio',
      title: 'Aposentar um exercício de código',
      description: 'Tira um exercício da lista da pessoa (já resolvido há tempo, repetido ou com defeito num teste).',
      inputShape: { exercicioId: z.string().describe('Id do exercício (de listar_exercicios).') },
      readOnly: false,
      run: async (args) => {
        const { exercicioId } = parse(retireExerciseSchema, args);
        await backend.retireExercise(exercicioId);
        return local
          ? 'Exercício removido do arquivo de pacote. Se a pessoa já tinha importado esse pacote, ele continua no app.'
          : 'Exercício aposentado: não aparece mais para a pessoa.';
      },
    },
    {
      name: 'criar_conceito',
      title: 'Criar um conceito pessoal',
      description:
        'Cria um conceito pessoal, só quando nada do catálogo serve: o mapa já tem mais de mil conceitos, então prefira sempre um que já existe (procure com listar_conceitos na trilha do assunto). ' +
        'O conceito entra no capítulo "Seus conceitos" da trilha. Slug curto em minúsculas com hífens; título e resumo em português; pré-requisitos com ids existentes.',
      inputShape: {
        slug: z.string().describe('Ex.: "event-delegation". Letras minúsculas, números e hífens.'),
        track: z.enum(TRACKS).describe('Id da trilha do mapa, ex.: "js".'),
        title: z.string().describe(`Título curto, até ${TEXT_LIMITS.conceptTitle} caracteres.`),
        summary: z.string().describe(`Uma frase sobre o conceito, até ${TEXT_LIMITS.conceptSummary} caracteres.`),
        prerequisites: z.array(z.string()).optional().describe('Ids de conceitos que vêm antes.'),
      },
      readOnly: false,
      run: async (args) => {
        const concept = parse(conceptInputSchema, args);
        const id = await backend.addConcept(concept);
        return `Conceito criado no capítulo "Seus conceitos" da trilha ${trackLabel(concept.track)}. Use o id "${id}" em criar_perguntas.`;
      },
    },
    {
      name: 'anotar_no_diario',
      title: 'Anotar no diário',
      description:
        'Guarda uma frase curta e concreta que ajuda a ensinar: algo que a pessoa disse mostrando que entendeu (learnerWords: true), uma analogia que funcionou, uma dificuldade, um resumo da sessão. Nunca dados sensíveis. Conte à pessoa o que anotou.',
      inputShape: {
        kind: z.enum(JOURNAL_KINDS).describe('insight = entendeu; difficulty = dificuldade; analogy = analogia; session = resumo da sessão.'),
        text: z.string().describe(`Até ${TEXT_LIMITS.journalText} caracteres.`),
        conceptId: z.string().nullish().describe('Id do conceito, se a anotação for sobre um.'),
        learnerWords: z.boolean().optional().describe('true quando o texto são palavras da própria pessoa.'),
      },
      readOnly: false,
      run: async (args) => {
        const entry = parse(journalEntryInputSchema, args);
        await backend.addJournal(entry);
        return 'Anotado no diário.';
      },
    },
    {
      name: 'atualizar_perfil',
      title: 'Atualizar o perfil de aprendizagem',
      description:
        'Atualiza como a pessoa aprende (ritmo, exemplos que funcionam, o que confunde) e os interesses que servem de tema para exemplos. Envie o texto completo: ele substitui o anterior. Nunca dados sensíveis. ' +
        'studyTracks troca as trilhas em que a pessoa quer focar: só quando ela pedir.',
      inputShape: {
        learningProfile: z.string().optional().describe(`Texto completo, até ${TEXT_LIMITS.learningProfile} caracteres.`),
        interests: z
          .array(z.string())
          .optional()
          .describe(`Lista completa, até ${COUNT_LIMITS.interestsMax} itens de até ${TEXT_LIMITS.interest} caracteres.`),
        studyTracks: z
          .array(z.enum(TRACKS))
          .optional()
          .describe('Lista completa das trilhas que a pessoa quer estudar (ids, ex.: ["js", "react"]); substitui a anterior. Só quando ela pedir.'),
      },
      readOnly: false,
      run: async (args) => {
        const patch = parse(updateProfileSchema, args);
        await backend.updateProfile(patch);
        return 'Perfil atualizado.';
      },
    },
  ];
}
