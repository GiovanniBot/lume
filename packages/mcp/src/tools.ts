import {
  AREAS,
  COUNT_LIMITS,
  JOURNAL_KINDS,
  TEXT_LIMITS,
  conceptIdSchema,
  conceptInputSchema,
  journalEntryInputSchema,
  profileUpdateSchema,
  questionInputSchema,
} from '@lume/core';
import { z } from 'zod';
import { AgentError, type Backend } from './backend';
import { formatIssues } from './errors';
import { formatConcepts, formatContext, formatQuestions } from './format';
import { TEACHING_INSTRUCTIONS } from './teaching';

/** At most this many questions per call (the database also caps creation per hour). */
export const MAX_QUESTIONS_PER_CALL = 20;

const createQuestionsSchema = z.object({
  perguntas: z.array(questionInputSchema).min(1).max(MAX_QUESTIONS_PER_CALL),
});
const listQuestionsSchema = z.object({ conceito: conceptIdSchema });
const retireSchema = z.object({ perguntaId: z.string().min(1) });
const updateProfileSchema = profileUpdateSchema
  .pick({ learningProfile: true, interests: true })
  .refine((value) => value.learningProfile !== undefined || value.interests !== undefined, {
    message: 'Envie learningProfile, interests ou os dois.',
  });
const listConceptsSchema = z.object({ area: z.enum(AREAS).optional() });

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
        'Instruções de como ensinar e de como criar perguntas no Lume. Leia no começo de toda conversa de estudo, antes de ler_contexto.',
      inputShape: {},
      readOnly: true,
      run: async () => TEACHING_INSTRUCTIONS,
    },
    {
      name: 'ler_contexto',
      title: 'Ler o contexto da pessoa',
      description:
        'Perfil, interesses, conceitos com cor e próxima revisão, últimos erros (com a alternativa errada escolhida), diário e limites. Chame antes de ensinar ou de criar perguntas.',
      inputShape: {},
      readOnly: true,
      run: async () => formatContext(await backend.getContext(), backend.mode),
    },
    {
      name: 'listar_conceitos',
      title: 'Listar conceitos',
      description:
        'O mapa completo de conceitos (catálogo e pessoais), com id, resumo, pré-requisitos e progresso. Use para achar o id certo antes de criar perguntas.',
      inputShape: { area: z.enum(AREAS).optional().describe('Filtra por área.') },
      readOnly: true,
      run: async (args) => {
        const { area } = parse(listConceptsSchema, args);
        const concepts = await backend.listConcepts();
        return formatConcepts(area ? concepts.filter((concept) => concept.area === area) : concepts, backend.mode);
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
        'código em inglês, até 12 linhas, com a saída conferida antes de salvar; explicação curta. Tudo ou nada: um erro recusa a chamada inteira.',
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
      name: 'criar_conceito',
      title: 'Criar um conceito pessoal',
      description:
        'Cria um conceito que não existe no mapa (confira antes com listar_conceitos). Slug curto em minúsculas com hífens; título e resumo em português; pré-requisitos com ids existentes.',
      inputShape: {
        slug: z.string().describe('Ex.: "event-delegation". Letras minúsculas, números e hífens.'),
        area: z.enum(AREAS).describe('Área do mapa.'),
        title: z.string().describe(`Título curto, até ${TEXT_LIMITS.conceptTitle} caracteres.`),
        summary: z.string().describe(`Uma frase sobre o conceito, até ${TEXT_LIMITS.conceptSummary} caracteres.`),
        prerequisites: z.array(z.string()).optional().describe('Ids de conceitos que vêm antes.'),
      },
      readOnly: false,
      run: async (args) => {
        const concept = parse(conceptInputSchema, args);
        const id = await backend.addConcept(concept);
        return `Conceito criado. Use o id "${id}" em criar_perguntas.`;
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
        'Atualiza como a pessoa aprende (ritmo, exemplos que funcionam, o que confunde) e os interesses que servem de tema para exemplos. Envie o texto completo: ele substitui o anterior. Nunca dados sensíveis.',
      inputShape: {
        learningProfile: z.string().optional().describe(`Texto completo, até ${TEXT_LIMITS.learningProfile} caracteres.`),
        interests: z
          .array(z.string())
          .optional()
          .describe(`Lista completa, até ${COUNT_LIMITS.interestsMax} itens de até ${TEXT_LIMITS.interest} caracteres.`),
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
