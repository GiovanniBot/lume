import {
  LIMITS,
  PERSONAL_CHAPTER,
  normalizeOption,
  personalConceptId,
  questionPackSchema,
  type Concept,
  type Exercise,
  type Lesson,
  type Question,
  type QuestionPack,
} from '@lume/core';
import { UserFacingError } from '../DataStore';

export interface ImportPlan {
  concepts: Concept[];
  questions: Question[];
  /** Questions already present (same concept, prompt and answer). */
  skipped: number;
  exercises: Exercise[];
  /** New lessons. */
  lessons: Lesson[];
  /** Active lessons the new ones replace (one active lesson per concept), already marked retired. */
  retiredLessons: Lesson[];
}

interface PlanInput {
  raw: unknown;
  userId: string;
  /** Catalog plus the learner's personal concepts. */
  knownConcepts: readonly Concept[];
  /** The learner's active questions. */
  activeQuestions: readonly Question[];
  /** The learner's active exercises. */
  activeExercises?: readonly Exercise[];
  /** The learner's active lessons. */
  activeLessons?: readonly Lesson[];
  now: Date;
  newId?: () => string;
}

/** Explains the first problem of an invalid pack in words the learner can act on. */
function describeIssue(issue: { path: PropertyKey[]; message: string }): string {
  const where = issue.path.map((part) => (typeof part === 'number' ? `[${part + 1}]` : `.${String(part)}`)).join('');
  return where ? `${issue.message} (em ${where.replace(/^\./, '')})` : issue.message;
}

function parsePack(raw: unknown): QuestionPack {
  const result = questionPackSchema.safeParse(raw);
  if (!result.success) {
    const [issue] = result.error.issues;
    throw new UserFacingError(`Este arquivo não é um pacote do Lume válido. ${issue ? describeIssue(issue) : ''}`.trim());
  }
  return result.data;
}

const exerciseKey = (conceptId: string, title: string) => `${conceptId}|${normalizeOption(title)}`;

const duplicateKey = (conceptId: string, prompt: string, answer: string) =>
  [conceptId, normalizeOption(prompt), normalizeOption(answer)].join('\u0000');

/**
 * Works out what importing a pack adds, without touching storage: new personal concepts,
 * new questions, and how many were already there. Throws a UserFacingError when the pack
 * is invalid or would go past a limit, so the import is all or nothing.
 */
export async function planImport({
  raw,
  userId,
  knownConcepts,
  activeQuestions,
  activeExercises = [],
  activeLessons = [],
  now,
  newId = () => crypto.randomUUID(),
}: PlanInput): Promise<ImportPlan> {
  const pack = parsePack(raw);
  const conceptsById = new Map(knownConcepts.map((concept) => [concept.id, concept]));
  const idBySlug = new Map<string, string>();
  const newConcepts: Concept[] = [];
  const lastPosition = new Map<Concept['track'], number>();
  for (const concept of knownConcepts) {
    lastPosition.set(concept.track, Math.max(lastPosition.get(concept.track) ?? 0, concept.position));
  }

  for (const input of pack.concepts) {
    const id = await personalConceptId(input.slug, userId);
    idBySlug.set(input.slug, id);
    if (conceptsById.has(id)) continue;
    const prerequisites = input.prerequisites.map((ref) => {
      const resolved = idBySlug.get(ref) ?? (conceptsById.has(ref) ? ref : undefined);
      if (!resolved) throw new UserFacingError(`O conceito "${input.title}" depende de "${ref}", que não existe.`);
      return resolved;
    });
    // Personal concepts go after everything already in their track, like in the database.
    const concept: Concept = {
      id,
      ownerId: userId,
      track: input.track,
      chapter: PERSONAL_CHAPTER,
      title: input.title,
      summary: input.summary,
      depth: null,
      position: (lastPosition.get(input.track) ?? 0) + 1,
      prerequisites,
    };
    lastPosition.set(input.track, concept.position);
    conceptsById.set(id, concept);
    newConcepts.push(concept);
  }

  const personalCount = [...conceptsById.values()].filter((concept) => concept.ownerId !== null).length;
  if (personalCount > LIMITS.personalConceptsPerUser) {
    throw new UserFacingError(`O limite é de ${LIMITS.personalConceptsPerUser} conceitos seus. Este pacote passaria disso.`);
  }

  const seen = new Set(activeQuestions.map((q) => duplicateKey(q.conceptId, q.prompt, q.correctAnswer)));
  const perConcept = new Map<string, number>();
  for (const question of activeQuestions) perConcept.set(question.conceptId, (perConcept.get(question.conceptId) ?? 0) + 1);

  const newQuestions: Question[] = [];
  let skipped = 0;
  for (const [index, input] of pack.questions.entries()) {
    const conceptId = idBySlug.get(input.conceptId) ?? (conceptsById.has(input.conceptId) ? input.conceptId : undefined);
    if (!conceptId) {
      throw new UserFacingError(`A pergunta ${index + 1} fala de um conceito que não existe ("${input.conceptId}").`);
    }
    const key = duplicateKey(conceptId, input.prompt, input.correctAnswer);
    if (seen.has(key)) {
      skipped++;
      continue;
    }
    seen.add(key);

    const count = (perConcept.get(conceptId) ?? 0) + 1;
    if (count > LIMITS.activeQuestionsPerConcept) {
      const title = conceptsById.get(conceptId)?.title ?? conceptId;
      throw new UserFacingError(`"${title}" passaria de ${LIMITS.activeQuestionsPerConcept} perguntas. Aposente algumas antes de importar.`);
    }
    perConcept.set(conceptId, count);
    newQuestions.push({ id: newId(), userId, ...input, conceptId, source: 'import', createdAt: now.toISOString(), retiredAt: null });
  }

  if (activeQuestions.length + newQuestions.length > LIMITS.activeQuestionsPerUser) {
    throw new UserFacingError(`O limite é de ${LIMITS.activeQuestionsPerUser} perguntas ativas. Este pacote passaria disso.`);
  }

  // Exercises: the same concept and title means the same exercise (importing a pack again adds only what is new).
  const seenExercises = new Set(activeExercises.map((e) => exerciseKey(e.conceptId, e.title)));
  const exercisesPerConcept = new Map<string, number>();
  for (const exercise of activeExercises) exercisesPerConcept.set(exercise.conceptId, (exercisesPerConcept.get(exercise.conceptId) ?? 0) + 1);
  const newExercises: Exercise[] = [];
  for (const [index, input] of pack.exercises.entries()) {
    const conceptId = idBySlug.get(input.conceptId) ?? (conceptsById.has(input.conceptId) ? input.conceptId : undefined);
    if (!conceptId) {
      throw new UserFacingError(`O exercício ${index + 1} fala de um conceito que não existe ("${input.conceptId}").`);
    }
    const key = exerciseKey(conceptId, input.title);
    if (seenExercises.has(key)) continue;
    seenExercises.add(key);
    const count = (exercisesPerConcept.get(conceptId) ?? 0) + 1;
    if (count > LIMITS.activeExercisesPerConcept) {
      const title = conceptsById.get(conceptId)?.title ?? conceptId;
      throw new UserFacingError(`"${title}" passaria de ${LIMITS.activeExercisesPerConcept} exercícios.`);
    }
    exercisesPerConcept.set(conceptId, count);
    newExercises.push({
      id: newId(),
      userId,
      conceptId,
      language: input.language,
      title: input.title,
      prompt: input.prompt,
      starterCode: input.starterCode,
      tests: input.tests,
      hints: input.hints,
      createdAt: now.toISOString(),
      retiredAt: null,
      code: null,
      attempts: 0,
      passedAt: null,
      lastRunAt: null,
      lastPassed: null,
      lastTotal: null,
    });
  }
  if (activeExercises.length + newExercises.length > LIMITS.activeExercisesPerUser) {
    throw new UserFacingError(`O limite é de ${LIMITS.activeExercisesPerUser} exercícios ativos. Este pacote passaria disso.`);
  }

  // Lessons: one active per concept, so a lesson replaces the concept's current one, unless it is the same text
  // (importing a pack again changes nothing). Within the pack, the last lesson of a concept wins.
  const lessonByConcept = new Map(activeLessons.map((lesson) => [lesson.conceptId, lesson]));
  const incoming = new Map<string, (typeof pack.lessons)[number]>();
  for (const [index, input] of pack.lessons.entries()) {
    const conceptId = idBySlug.get(input.conceptId) ?? (conceptsById.has(input.conceptId) ? input.conceptId : undefined);
    if (!conceptId) {
      throw new UserFacingError(`A lição ${index + 1} fala de um conceito que não existe ("${input.conceptId}").`);
    }
    incoming.set(conceptId, input);
  }
  const newLessons: Lesson[] = [];
  const retiredLessons: Lesson[] = [];
  for (const [conceptId, input] of incoming) {
    const current = lessonByConcept.get(conceptId);
    if (current && current.title === input.title && current.body === input.body) continue;
    if (current) retiredLessons.push({ ...current, retiredAt: now.toISOString() });
    newLessons.push({
      id: newId(),
      userId,
      conceptId,
      title: input.title,
      body: input.body,
      reason: input.reason,
      createdAt: now.toISOString(),
      retiredAt: null,
      readAt: null,
    });
  }
  if (activeLessons.length - retiredLessons.length + newLessons.length > LIMITS.activeLessonsPerUser) {
    throw new UserFacingError(`O limite é de ${LIMITS.activeLessonsPerUser} lições ativas. Este pacote passaria disso.`);
  }

  return {
    concepts: newConcepts,
    questions: newQuestions,
    skipped,
    exercises: newExercises,
    lessons: newLessons,
    retiredLessons,
  };
}
