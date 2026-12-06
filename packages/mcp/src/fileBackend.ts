import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import {
  COUNT_LIMITS,
  LIMITS,
  PERSONAL_CHAPTER,
  TRACKS,
  charLength,
  conceptInputSchema,
  exerciseInputSchema,
  lessonInputSchema,
  normalizeOption,
  questionInputSchema,
  summarizeExercises,
  summarizePath,
  trackSchema,
  type ConceptInput,
  type ExerciseInput,
  type JournalEntryInput,
  type LessonInput,
  type QuestionInput,
} from '@lume/core';
import { CONCEPT_CATALOG } from '@lume/core/catalog';
import { z } from 'zod';
import {
  AgentError,
  type AgentConcept,
  type AgentContext,
  type AgentExercise,
  type AgentJournalEntry,
  type AgentLesson,
  type AgentQuestion,
  type Backend,
  type ProfilePatch,
} from './backend';
import { formatIssues } from './errors';

/**
 * The pack file, in the format the app imports (Agente → Importar pacote). Questions, exercises and lessons also
 * carry an `id` and `createdAt` so the agent can list and retire them; the app ignores those fields.
 */
const storedQuestionSchema = questionInputSchema.and(
  z.object({ id: z.string(), createdAt: z.string().nullable().default(null) }),
);
const storedExerciseSchema = exerciseInputSchema.extend({ id: z.string(), createdAt: z.string().nullable().default(null) });
const storedLessonSchema = lessonInputSchema.extend({ id: z.string(), createdAt: z.string().nullable().default(null) });
const packFileSchema = z.object({
  format: z.literal('lume-pack'),
  version: z.literal(1),
  concepts: z.array(conceptInputSchema).default([]),
  questions: z.array(storedQuestionSchema).default([]),
  exercises: z.array(storedExerciseSchema).default([]),
  lessons: z.array(storedLessonSchema).default([]),
});
type PackFile = z.infer<typeof packFileSchema>;

/** What only the agent needs: how the learner learns, what they chose to study and the journal. Lives next to the pack. */
const sidecarSchema = z.object({
  learningProfile: z.string().default(''),
  interests: z.array(z.string()).default([]),
  studyTracks: z.array(trackSchema).nullable().default(null),
  journal: z
    .array(
      z.object({
        id: z.string(),
        conceptId: z.string().nullable(),
        kind: z.enum(['insight', 'difficulty', 'analogy', 'session']),
        text: z.string(),
        learnerWords: z.boolean(),
        createdAt: z.string(),
      }),
    )
    .default([]),
});
type Sidecar = z.infer<typeof sidecarSchema>;

/** `perguntas.lume-pack.json` → `perguntas.lume-agente.json`; any other name gets `.agente.json` appended. */
export function sidecarPath(packPath: string): string {
  return packPath.endsWith('.lume-pack.json') ? packPath.replace(/\.lume-pack\.json$/, '.lume-agente.json') : `${packPath}.agente.json`;
}

const exerciseKey = (conceptId: string, title: string) => [conceptId, normalizeOption(title)].join('\u0000');

/** Local mode never sees the learner's progress: it stays in the app. */
const NO_PROGRESS = { code: null, attempts: 0, passedAt: null, lastRunAt: null, lastPassed: null, lastTotal: null } as const;

const duplicateKey = (conceptId: string, prompt: string, answer: string) =>
  [conceptId, normalizeOption(prompt), normalizeOption(answer)].join('\u0000');

async function readJson(path: string): Promise<unknown> {
  try {
    return JSON.parse(await readFile(path, 'utf8'));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
    throw new AgentError(`Não consegui ler ${path}: o arquivo não é um JSON válido. Corrija ou apague o arquivo.`);
  }
}

/** Write to a temp file, then rename: a crash never leaves half a pack behind. */
async function writeJson(path: string, value: unknown): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  const temp = `${path}.${process.pid}.tmp`;
  await writeFile(temp, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
  await rename(temp, path);
}

interface FileBackendOptions {
  now?: () => Date;
  newId?: () => string;
}

/**
 * Local mode: no server yet, so the agent writes a pack file the learner imports in the app.
 * Same validation and limits as the database; review results stay in the app and are not visible here.
 */
export class FileBackend implements Backend {
  readonly mode = 'local' as const;
  private readonly now: () => Date;
  private readonly newId: () => string;

  constructor(
    readonly packPath: string,
    options: FileBackendOptions = {},
  ) {
    this.now = options.now ?? (() => new Date());
    this.newId = options.newId ?? randomUUID;
  }

  private async readPack(): Promise<PackFile> {
    const raw = await readJson(this.packPath);
    if (raw === undefined) return { format: 'lume-pack', version: 1, concepts: [], questions: [], exercises: [], lessons: [] };
    const parsed = packFileSchema.safeParse(raw);
    if (!parsed.success) {
      throw new AgentError(`O arquivo ${this.packPath} não é um pacote do Lume válido:\n${formatIssues(parsed.error)}`);
    }
    return parsed.data;
  }

  private async readSidecar(): Promise<Sidecar> {
    const raw = await readJson(sidecarPath(this.packPath));
    const parsed = sidecarSchema.safeParse(raw ?? {});
    return parsed.success ? parsed.data : sidecarSchema.parse({});
  }

  async listConcepts(): Promise<AgentConcept[]> {
    const pack = await this.readPack();
    const counts = new Map<string, number>();
    for (const question of pack.questions) counts.set(question.conceptId, (counts.get(question.conceptId) ?? 0) + 1);
    const progress = { box: null, dueOn: null, correctCount: 0, wrongCount: 0 };

    const catalog = CONCEPT_CATALOG.map((concept) => ({
      position: concept.position,
      concept: {
        id: concept.id,
        track: concept.track,
        chapter: concept.chapter,
        depth: concept.depth,
        title: concept.title,
        summary: concept.summary,
        personal: false,
        prerequisites: [...concept.prerequisites],
        activeQuestions: counts.get(concept.id) ?? 0,
        ...progress,
      },
    }));
    // Personal concepts follow the catalog in their track, in the order they were created.
    const personal = pack.concepts.map((concept, index) => ({
      position: 100_000 + index,
      concept: {
        id: concept.slug,
        track: concept.track,
        chapter: PERSONAL_CHAPTER,
        depth: null,
        title: concept.title,
        summary: concept.summary,
        personal: true,
        prerequisites: concept.prerequisites,
        activeQuestions: counts.get(concept.slug) ?? 0,
        ...progress,
      },
    }));
    return [...catalog, ...personal]
      .sort((a, b) => TRACKS.indexOf(a.concept.track) - TRACKS.indexOf(b.concept.track) || a.position - b.position)
      .map((entry) => entry.concept);
  }

  async getContext(): Promise<AgentContext> {
    const [concepts, sidecar, pack] = await Promise.all([this.listConcepts(), this.readSidecar(), this.readPack()]);
    return {
      profile: {
        displayName: '',
        learningProfile: sidecar.learningProfile,
        interests: sidecar.interests,
        dailyGoal: COUNT_LIMITS.dailyGoalDefault,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        studyTracks: sidecar.studyTracks,
      },
      concepts,
      recentMistakes: [],
      journal: [...sidecar.journal].reverse().slice(0, 30) as AgentJournalEntry[],
      // Results stay in the app; only how many exercises each concept has.
      exercises: summarizeExercises(
        pack.exercises.map((exercise) => ({ ...exercise, ...NO_PROGRESS, userId: 'local', retiredAt: null, createdAt: exercise.createdAt ?? '' })),
      ),
      // The path as the pack has it: what was read or solved stays in the app.
      path: summarizePath(
        pack.lessons.map((lesson) => ({ conceptId: lesson.conceptId, createdAt: lesson.createdAt ?? '', retiredAt: null, readAt: null })),
        pack.exercises.map((exercise) => ({ conceptId: exercise.conceptId, createdAt: exercise.createdAt ?? '', retiredAt: null, passedAt: null })),
      ),
      // Review answers stay in the app too.
      reinforcement: [],
      limits: { ...LIMITS },
    };
  }

  async listQuestions(conceptId: string): Promise<AgentQuestion[]> {
    const pack = await this.readPack();
    return pack.questions.filter((question) => question.conceptId === conceptId);
  }

  async createQuestions(questions: QuestionInput[]): Promise<string[]> {
    const pack = await this.readPack();
    const known = new Set([...CONCEPT_CATALOG.map((concept) => concept.id), ...pack.concepts.map((concept) => concept.slug)]);
    const seen = new Set(pack.questions.map((q) => duplicateKey(q.conceptId, q.prompt, q.correctAnswer)));
    const perConcept = new Map<string, number>();
    for (const question of pack.questions) perConcept.set(question.conceptId, (perConcept.get(question.conceptId) ?? 0) + 1);

    const created: PackFile['questions'] = [];
    for (const [index, question] of questions.entries()) {
      const reject = (reason: string) => new AgentError(`Pergunta ${index + 1} recusada: ${reason} Nada desta chamada foi salvo.`);
      if (!known.has(question.conceptId)) {
        throw reject(`conceito desconhecido: ${question.conceptId}. Veja os ids com listar_conceitos ou crie um com criar_conceito.`);
      }
      const key = duplicateKey(question.conceptId, question.prompt, question.correctAnswer);
      if (seen.has(key)) throw reject('já existe uma pergunta igual (mesmo enunciado e mesma resposta certa).');
      seen.add(key);
      const count = (perConcept.get(question.conceptId) ?? 0) + 1;
      if (count > LIMITS.activeQuestionsPerConcept) {
        throw reject(
          `limite atingido: no máximo ${LIMITS.activeQuestionsPerConcept} perguntas ativas por conceito (${question.conceptId}). Aposente as fáceis demais ou repetidas com aposentar_pergunta.`,
        );
      }
      perConcept.set(question.conceptId, count);
      created.push({ ...question, id: this.newId(), createdAt: this.now().toISOString() });
    }
    if (pack.questions.length + created.length > LIMITS.activeQuestionsPerUser) {
      throw new AgentError(
        `Limite atingido: no máximo ${LIMITS.activeQuestionsPerUser} perguntas no pacote. Aposente perguntas antes de criar outras. Nada desta chamada foi salvo.`,
      );
    }
    pack.questions.push(...created);
    await writeJson(this.packPath, pack);
    return created.map((question) => question.id);
  }

  async retireQuestion(questionId: string): Promise<void> {
    const pack = await this.readPack();
    const remaining = pack.questions.filter((question) => question.id !== questionId);
    if (remaining.length === pack.questions.length) {
      throw new AgentError(`Pergunta não encontrada no pacote: ${questionId}. Veja os ids com listar_perguntas.`);
    }
    await writeJson(this.packPath, { ...pack, questions: remaining });
  }

  async addConcept(concept: ConceptInput): Promise<string> {
    const pack = await this.readPack();
    if (CONCEPT_CATALOG.some((item) => item.id === concept.slug)) {
      throw new AgentError(`"${concept.slug}" já existe no catálogo do Lume. Use esse id nas perguntas.`);
    }
    if (pack.concepts.some((item) => item.slug === concept.slug)) {
      throw new AgentError(`Esse conceito já existe: ${concept.slug}. Use esse id nas perguntas.`);
    }
    if (pack.concepts.length >= LIMITS.personalConceptsPerUser) {
      throw new AgentError(
        `Limite atingido: no máximo ${LIMITS.personalConceptsPerUser} conceitos pessoais. Use um conceito que já existe (listar_conceitos).`,
      );
    }
    const known = new Set([...CONCEPT_CATALOG.map((item) => item.id), ...pack.concepts.map((item) => item.slug)]);
    const unknown = concept.prerequisites.find((id) => !known.has(id));
    if (unknown) throw new AgentError(`Pré-requisito desconhecido: ${unknown}. Use ids de listar_conceitos.`);

    pack.concepts.push(concept);
    await writeJson(this.packPath, pack);
    return concept.slug;
  }

  async addJournal(entry: JournalEntryInput): Promise<string> {
    const sidecar = await this.readSidecar();
    const now = this.now();
    const today = now.toDateString();
    const todayCount = sidecar.journal.filter((item) => new Date(item.createdAt).toDateString() === today).length;
    if (todayCount >= LIMITS.journalEntriesPerDay) {
      throw new AgentError(
        `Limite atingido: no máximo ${LIMITS.journalEntriesPerDay} anotações no diário por dia. Guarde só o essencial e anote o resto amanhã.`,
      );
    }
    const id = this.newId();
    sidecar.journal.push({ id, ...entry, createdAt: now.toISOString() });
    // Keep the newest entries, like the database does.
    sidecar.journal = sidecar.journal.slice(-LIMITS.journalEntriesKept);
    await writeJson(sidecarPath(this.packPath), sidecar);
    return id;
  }

  async listExercises(conceptId?: string): Promise<AgentExercise[]> {
    const pack = await this.readPack();
    return pack.exercises
      .filter((exercise) => conceptId === undefined || exercise.conceptId === conceptId)
      .map((exercise) => ({ ...exercise, ...NO_PROGRESS }));
  }

  async createExercises(exercises: ExerciseInput[]): Promise<string[]> {
    const pack = await this.readPack();
    const known = new Set([...CONCEPT_CATALOG.map((concept) => concept.id), ...pack.concepts.map((concept) => concept.slug)]);
    const seen = new Set(pack.exercises.map((e) => exerciseKey(e.conceptId, e.title)));
    const perConcept = new Map<string, number>();
    for (const exercise of pack.exercises) perConcept.set(exercise.conceptId, (perConcept.get(exercise.conceptId) ?? 0) + 1);

    const created: PackFile['exercises'] = [];
    for (const [index, exercise] of exercises.entries()) {
      const reject = (reason: string) => new AgentError(`Exercício ${index + 1} recusado: ${reason} Nada desta chamada foi salvo.`);
      if (!known.has(exercise.conceptId)) {
        throw reject(`conceito desconhecido: ${exercise.conceptId}. Veja os ids com listar_conceitos ou crie um com criar_conceito.`);
      }
      const key = exerciseKey(exercise.conceptId, exercise.title);
      if (seen.has(key)) throw reject('já existe um exercício com esse título nesse conceito.');
      seen.add(key);
      const count = (perConcept.get(exercise.conceptId) ?? 0) + 1;
      if (count > LIMITS.activeExercisesPerConcept) {
        throw reject(
          `limite atingido: no máximo ${LIMITS.activeExercisesPerConcept} exercícios ativos por conceito (${exercise.conceptId}). Aposente os que a pessoa já resolveu com aposentar_exercicio.`,
        );
      }
      perConcept.set(exercise.conceptId, count);
      created.push({ ...exercise, id: this.newId(), createdAt: this.now().toISOString() });
    }
    if (pack.exercises.length + created.length > LIMITS.activeExercisesPerUser) {
      throw new AgentError(
        `Limite atingido: no máximo ${LIMITS.activeExercisesPerUser} exercícios no pacote. Aposente exercícios antes de criar outros. Nada desta chamada foi salvo.`,
      );
    }
    pack.exercises.push(...created);
    await writeJson(this.packPath, pack);
    return created.map((exercise) => exercise.id);
  }

  async retireExercise(exerciseId: string): Promise<void> {
    const pack = await this.readPack();
    const remaining = pack.exercises.filter((exercise) => exercise.id !== exerciseId);
    if (remaining.length === pack.exercises.length) {
      throw new AgentError(`Exercício não encontrado no pacote: ${exerciseId}. Veja os ids com listar_exercicios.`);
    }
    await writeJson(this.packPath, { ...pack, exercises: remaining });
  }

  async updateProfile(patch: ProfilePatch): Promise<void> {
    const sidecar = await this.readSidecar();
    if (patch.learningProfile !== undefined) sidecar.learningProfile = patch.learningProfile;
    if (patch.interests !== undefined) sidecar.interests = patch.interests;
    if (patch.studyTracks !== undefined) sidecar.studyTracks = patch.studyTracks;
    await writeJson(sidecarPath(this.packPath), sidecar);
  }

  async listLessons(conceptId?: string): Promise<AgentLesson[]> {
    const pack = await this.readPack();
    return pack.lessons
      .filter((lesson) => conceptId === undefined || lesson.conceptId === conceptId)
      .map((lesson) => ({
        id: lesson.id,
        conceptId: lesson.conceptId,
        title: lesson.title,
        body: conceptId === undefined ? null : lesson.body,
        bodyLength: charLength(lesson.body),
        reason: lesson.reason,
        createdAt: lesson.createdAt,
        readAt: null,
      }));
  }

  async createLesson(lesson: LessonInput): Promise<string> {
    const pack = await this.readPack();
    const known = new Set([...CONCEPT_CATALOG.map((concept) => concept.id), ...pack.concepts.map((concept) => concept.slug)]);
    if (!known.has(lesson.conceptId)) {
      throw new AgentError(`Lição recusada: conceito desconhecido: ${lesson.conceptId}. Veja os ids com listar_conceitos ou crie um com criar_conceito.`);
    }
    // One lesson per concept, like the database: the new one replaces the old.
    const others = pack.lessons.filter((item) => item.conceptId !== lesson.conceptId);
    if (others.length >= LIMITS.activeLessonsPerUser) {
      throw new AgentError(
        `Limite atingido: no máximo ${LIMITS.activeLessonsPerUser} lições no pacote. Aposente lições com aposentar_licao antes de criar outras.`,
      );
    }
    const id = this.newId();
    await writeJson(this.packPath, { ...pack, lessons: [...others, { ...lesson, id, createdAt: this.now().toISOString() }] });
    return id;
  }

  async retireLesson(lessonId: string): Promise<void> {
    const pack = await this.readPack();
    const remaining = pack.lessons.filter((lesson) => lesson.id !== lessonId);
    if (remaining.length === pack.lessons.length) {
      throw new AgentError(`Lição não encontrada no pacote: ${lessonId}. Veja os ids com listar_licoes.`);
    }
    await writeJson(this.packPath, { ...pack, lessons: remaining });
  }
}
