import {
  COUNT_LIMITS,
  LIMITS,
  PERSONAL_CHAPTER,
  TEXT_LIMITS,
  conceptSlug,
  exerciseRunSchema,
  journalEntryInputSchema,
  localDay,
  noteCommentSchema,
  noteInputSchema,
  profileUpdateSchema,
  type Concept,
  type Exercise,
  type ExerciseRun,
  type JournalEntry,
  type JournalEntryInput,
  type Lesson,
  type Note,
  type NoteInput,
  type Profile,
  type ProfileUpdate,
  type QuestionPack,
} from '@lume/core';
import type { IDBPDatabase } from 'idb';
import {
  UserFacingError,
  type ImportResult,
  type LocalDataStore,
  type MyDataExport,
  type ReviewInput,
  type SessionUser,
} from '../DataStore';
import { loadCatalog } from '../catalog';
import { deviceTimeZone, nextMastery } from '../review';
import { openLumeDB, type LumeDB } from './database';
import { planImport } from './packImport';

/** Local mode has a single learner per browser. */
export const LOCAL_USER: SessionUser = { id: 'local', email: null };

function defaultProfile(): Profile {
  return {
    userId: LOCAL_USER.id,
    displayName: '',
    learningProfile: '',
    interests: [],
    dailyGoal: COUNT_LIMITS.dailyGoalDefault,
    reminderTime: null,
    timezone: deviceTimeZone(),
    studyTracks: null,
  };
}

/** Personal concepts saved before tracks existed carry `area` (each old area is a track with the same id). */
function readConcept(stored: Concept): Concept {
  const legacy = stored as Concept & { area?: Concept['track'] };
  if (legacy.track) return stored;
  const { area, ...rest } = legacy;
  return { ...rest, track: area ?? 'js', chapter: PERSONAL_CHAPTER, depth: null };
}

export class LocalStore implements LocalDataStore {
  readonly mode = 'local';
  private readonly db: Promise<IDBPDatabase<LumeDB>>;
  private readonly listeners = new Set<(user: SessionUser | null) => void>();

  constructor(
    dbName = 'lume',
    private readonly now: () => Date = () => new Date(),
  ) {
    this.db = openLumeDB(dbName);
  }

  // --- session -------------------------------------------------------------

  async getUser(): Promise<SessionUser | null> {
    const session = await (await this.db).get('meta', 'session');
    return session ? LOCAL_USER : null;
  }

  onUserChange(listener: (user: SessionUser | null) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  async startLocalSession(): Promise<void> {
    await (await this.db).put('meta', { startedAt: this.now().toISOString() }, 'session');
    this.listeners.forEach((listener) => listener(LOCAL_USER));
  }

  /** Leaves the app; the data stays in this browser for next time. */
  async signOut(): Promise<void> {
    await (await this.db).delete('meta', 'session');
    this.listeners.forEach((listener) => listener(null));
  }

  // --- reads ---------------------------------------------------------------

  async listConcepts(): Promise<Concept[]> {
    const [{ CONCEPT_CATALOG }, personal] = await Promise.all([loadCatalog(), this.personalConcepts()]);
    return [...CONCEPT_CATALOG, ...personal];
  }

  private async personalConcepts(): Promise<Concept[]> {
    return (await (await this.db).getAll('concepts')).map(readConcept);
  }

  async listQuestions() {
    const all = await (await this.db).getAll('questions');
    return all.filter((question) => question.retiredAt === null);
  }

  async listMastery() {
    return (await this.db).getAll('mastery');
  }

  async listStudyDays() {
    return (await this.db).getAll('studyDays');
  }

  async getProfile(): Promise<Profile> {
    const stored = await (await this.db).get('profile', LOCAL_USER.id);
    // Profiles saved before study tracks existed have no field: the learner was never asked.
    return stored ? { ...stored, studyTracks: stored.studyTracks ?? null } : defaultProfile();
  }

  async updateProfile(update: ProfileUpdate): Promise<Profile> {
    const parsed = profileUpdateSchema.safeParse(update);
    if (!parsed.success) throw new UserFacingError(parsed.error.issues[0]?.message ?? 'Confira os campos.');
    const profile = { ...(await this.getProfile()), ...parsed.data };
    await (await this.db).put('profile', profile);
    return profile;
  }

  // --- review --------------------------------------------------------------

  async recordReview(review: ReviewInput): Promise<void> {
    const db = await this.db;
    const now = this.now();
    const today = localDay(now, (await this.getProfile()).timezone);
    const tx = db.transaction(['questions', 'mastery', 'answers', 'studyDays'], 'readwrite');

    const question = await tx.objectStore('questions').get(review.questionId);
    if (!question) throw new UserFacingError('Essa pergunta não existe mais.');

    await tx.objectStore('answers').add({
      id: crypto.randomUUID(),
      userId: LOCAL_USER.id,
      questionId: question.id,
      conceptId: question.conceptId,
      correct: review.correct,
      chosenAnswer: review.chosenAnswer,
      ...(review.dontKnow ? { dontKnow: true } : {}),
      durationMs: Math.max(0, Math.round(review.durationMs)),
      answeredAt: now.toISOString(),
    });

    const mastery = nextMastery(await tx.objectStore('mastery').get(question.conceptId), question, review, today, now);
    if (mastery) await tx.objectStore('mastery').put(mastery);

    // Every answer counts towards the streak, extra questions included (same rule as the database).
    const studyDay = await tx.objectStore('studyDays').get(today);
    await tx.objectStore('studyDays').put({ userId: LOCAL_USER.id, day: today, reviews: (studyDay?.reviews ?? 0) + 1 });

    // Keep only the latest answers; mastery already holds the totals.
    const answers = tx.objectStore('answers');
    let excess = (await answers.count()) - LIMITS.answersKept;
    let cursor = excess > 0 ? await answers.index('byTime').openCursor() : null;
    while (cursor && excess-- > 0) {
      await cursor.delete();
      cursor = await cursor.continue();
    }
    await tx.done;
  }

  async answeredQuestionIds(questionIds: readonly string[]): Promise<string[]> {
    if (questionIds.length === 0) return [];
    const wanted = new Set(questionIds);
    const answers = await (await this.db).getAll('answers');
    const ids = answers.flatMap(({ questionId }) => (questionId !== null && wanted.has(questionId) ? [questionId] : []));
    return [...new Set(ids)];
  }

  // --- coding exercises ----------------------------------------------------

  async listExercises(options: { includeRetired?: boolean } = {}): Promise<Exercise[]> {
    const all = await (await this.db).getAll('exercises');
    return options.includeRetired ? all : all.filter((exercise) => exercise.retiredAt === null);
  }

  async getExercise(id: string): Promise<Exercise | null> {
    return (await (await this.db).get('exercises', id)) ?? null;
  }

  async saveExerciseCode(id: string, code: string): Promise<void> {
    if (code.length > TEXT_LIMITS.exerciseCode) {
      throw new UserFacingError(`Seu código passou de ${TEXT_LIMITS.exerciseCode} caracteres e não foi salvo.`);
    }
    const tx = (await this.db).transaction('exercises', 'readwrite');
    const exercise = await tx.store.get(id);
    if (!exercise) throw new UserFacingError('Esse exercício não existe mais.');
    await tx.store.put({ ...exercise, code });
    await tx.done;
  }

  async recordExerciseRun(run: ExerciseRun): Promise<Exercise> {
    const parsed = exerciseRunSchema.safeParse(run);
    if (!parsed.success) throw new UserFacingError(parsed.error.issues[0]?.message ?? 'Não deu para salvar o resultado.');
    const { exerciseId, code, passed, total } = parsed.data;
    const now = this.now().toISOString();
    const tx = (await this.db).transaction('exercises', 'readwrite');
    const exercise = await tx.store.get(exerciseId);
    if (!exercise) throw new UserFacingError('Esse exercício não existe mais.');
    const updated: Exercise = {
      ...exercise,
      code,
      attempts: exercise.attempts + 1,
      lastRunAt: now,
      lastPassed: passed,
      lastTotal: total,
      // The first time every test passed stays (same rule as the database).
      passedAt: exercise.passedAt ?? (passed === total ? now : null),
    };
    await tx.store.put(updated);
    await tx.done;
    return updated;
  }

  // --- lessons ---------------------------------------------------------------

  async listLessons(options: { includeRetired?: boolean } = {}): Promise<Lesson[]> {
    const all = await (await this.db).getAll('lessons');
    return options.includeRetired ? all : all.filter((lesson) => lesson.retiredAt === null);
  }

  async getLesson(id: string): Promise<Lesson | null> {
    return (await (await this.db).get('lessons', id)) ?? null;
  }

  async markLessonRead(id: string): Promise<Lesson> {
    const tx = (await this.db).transaction('lessons', 'readwrite');
    const lesson = await tx.store.get(id);
    if (!lesson) throw new UserFacingError('Essa lição não existe mais.');
    // The first reading stays (same rule as the database).
    const updated: Lesson = { ...lesson, readAt: lesson.readAt ?? this.now().toISOString() };
    await tx.store.put(updated);
    await tx.done;
    return updated;
  }

  // --- study diary -----------------------------------------------------------

  async addJournalEntries(entries: readonly JournalEntryInput[]): Promise<void> {
    const parsed = entries.map((entry) => journalEntryInputSchema.safeParse(entry));
    const invalid = parsed.find((result) => !result.success);
    if (invalid && !invalid.success) throw new UserFacingError(invalid.error.issues[0]?.message ?? 'Confira as anotações.');
    const valid = parsed.flatMap((result) => (result.success ? [result.data] : []));
    if (valid.length === 0) return;

    // Same rules as the database: a known concept, the daily count, and only the newest entries kept.
    const known = new Set((await this.listConcepts()).map((concept) => concept.id));
    if (valid.some((entry) => entry.conceptId !== null && !known.has(entry.conceptId))) {
      throw new UserFacingError('Esse conceito não existe mais.');
    }
    const now = this.now();
    const { timezone } = await this.getProfile();
    const today = localDay(now, timezone);
    const tx = (await this.db).transaction('journal', 'readwrite');
    const todayCount = (await tx.store.getAll()).filter((entry) => localDay(new Date(entry.createdAt), timezone) === today).length;
    if (todayCount + valid.length > LIMITS.journalEntriesPerDay) {
      throw new UserFacingError(`Você já guardou ${LIMITS.journalEntriesPerDay} anotações no diário hoje. Guarde o resto amanhã.`);
    }
    for (const entry of valid) {
      await tx.store.add({ id: crypto.randomUUID(), userId: LOCAL_USER.id, ...entry, createdAt: now.toISOString() });
    }
    let excess = (await tx.store.count()) - LIMITS.journalEntriesKept;
    let cursor = excess > 0 ? await tx.store.index('byTime').openCursor() : null;
    while (cursor && excess-- > 0) {
      await cursor.delete();
      cursor = await cursor.continue();
    }
    await tx.done;
  }

  async listJournal(options: { conceptId?: string; limit?: number } = {}): Promise<JournalEntry[]> {
    const all = await (await this.db).getAllFromIndex('journal', 'byTime');
    const entries = all.reverse().filter((entry) => options.conceptId === undefined || entry.conceptId === options.conceptId);
    return options.limit === undefined ? entries : entries.slice(0, options.limit);
  }

  async deleteJournalEntry(id: string): Promise<void> {
    await (await this.db).delete('journal', id);
  }

  // --- notes -----------------------------------------------------------------

  async listNotes(options: { conceptId?: string; lessonId?: string } = {}): Promise<Note[]> {
    const all = await (await this.db).getAllFromIndex('notes', 'byTime');
    return all
      .reverse()
      .filter((note) => (options.conceptId === undefined || note.conceptId === options.conceptId) && (options.lessonId === undefined || note.lessonId === options.lessonId));
  }

  async addNote(input: NoteInput): Promise<Note> {
    const parsed = noteInputSchema.safeParse(input);
    if (!parsed.success) throw new UserFacingError(parsed.error.issues[0]?.message ?? 'Não deu para guardar esse trecho.');
    const { lessonId, ...fields } = parsed.data;
    // Same rules as the database: the learner's own lesson gives the concept and the title; a known concept; the limits.
    const lesson = lessonId === null ? null : await this.getLesson(lessonId);
    if (lessonId !== null && !lesson) throw new UserFacingError('Essa base não existe mais.');
    const conceptId = lesson?.conceptId ?? fields.conceptId;
    if (!(await this.listConcepts()).some((concept) => concept.id === conceptId)) throw new UserFacingError('Esse conceito não existe mais.');
    const now = this.now();
    const { timezone } = await this.getProfile();
    const today = localDay(now, timezone);
    const tx = (await this.db).transaction('notes', 'readwrite');
    const all = await tx.store.getAll();
    if (all.filter((note) => localDay(new Date(note.createdAt), timezone) === today).length >= LIMITS.notesCreatedPerDay) {
      throw new UserFacingError(`Você já guardou ${LIMITS.notesCreatedPerDay} trechos hoje. Guarde o resto amanhã.`);
    }
    if (all.length >= LIMITS.notesPerUser) {
      throw new UserFacingError(`Você já tem ${LIMITS.notesPerUser} anotações. Remova algumas que não usa mais para guardar outras.`);
    }
    const note: Note = {
      id: crypto.randomUUID(),
      userId: LOCAL_USER.id,
      ...fields,
      conceptId,
      lessonId,
      lessonTitle: lesson?.title ?? fields.lessonTitle,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    };
    await tx.store.add(note);
    await tx.done;
    return note;
  }

  async updateNoteComment(id: string, comment: string | null): Promise<Note> {
    const parsed = noteCommentSchema.safeParse(comment);
    if (!parsed.success) throw new UserFacingError(parsed.error.issues[0]?.message ?? 'Confira o comentário.');
    const tx = (await this.db).transaction('notes', 'readwrite');
    const note = await tx.store.get(id);
    if (!note) throw new UserFacingError('Essa anotação não existe mais.');
    const updated: Note = note.comment === parsed.data ? note : { ...note, comment: parsed.data, updatedAt: this.now().toISOString() };
    await tx.store.put(updated);
    await tx.done;
    return updated;
  }

  async deleteNote(id: string): Promise<void> {
    await (await this.db).delete('notes', id);
  }

  // --- question packs ------------------------------------------------------

  async importPack(raw: unknown): Promise<ImportResult> {
    const plan = await planImport({
      raw,
      userId: LOCAL_USER.id,
      knownConcepts: await this.listConcepts(),
      activeQuestions: await this.listQuestions(),
      activeExercises: await this.listExercises(),
      activeLessons: await this.listLessons(),
      now: this.now(),
    });
    const tx = (await this.db).transaction(['concepts', 'questions', 'exercises', 'lessons'], 'readwrite');
    await Promise.all([
      ...plan.concepts.map((concept) => tx.objectStore('concepts').put(concept)),
      ...plan.questions.map((question) => tx.objectStore('questions').put(question)),
      ...plan.exercises.map((exercise) => tx.objectStore('exercises').put(exercise)),
      ...plan.retiredLessons.map((lesson) => tx.objectStore('lessons').put(lesson)),
      ...plan.lessons.map((lesson) => tx.objectStore('lessons').put(lesson)),
    ]);
    // Like the database, only the newest retired lessons are kept.
    const retired = (await tx.objectStore('lessons').getAll())
      .filter((lesson) => lesson.retiredAt !== null)
      .sort((a, b) => (b.retiredAt ?? '').localeCompare(a.retiredAt ?? '') || b.id.localeCompare(a.id));
    const pruned = retired.slice(LIMITS.retiredLessonsKept);
    await Promise.all(pruned.map((lesson) => tx.objectStore('lessons').delete(lesson.id)));
    await tx.done;
    // A note outlives its lesson (like `on delete set null`).
    if (pruned.length > 0) await this.unlinkNotes(new Set(pruned.map((lesson) => lesson.id)));
    return { added: plan.questions.length, skipped: plan.skipped, exercises: plan.exercises.length, lessons: plan.lessons.length };
  }

  private async unlinkNotes(lessonIds: ReadonlySet<string>): Promise<void> {
    const tx = (await this.db).transaction('notes', 'readwrite');
    for (const note of await tx.store.getAll()) {
      if (note.lessonId !== null && lessonIds.has(note.lessonId)) await tx.store.put({ ...note, lessonId: null });
    }
    await tx.done;
  }

  async exportPack(): Promise<QuestionPack> {
    const [questions, personal, exercises, lessons] = await Promise.all([
      this.listQuestions(),
      this.personalConcepts(),
      this.listExercises(),
      this.listLessons(),
    ]);
    // Personal ids carry a suffix tied to this learner; the pack uses plain slugs.
    const personalIds = new Set(personal.map((concept) => concept.id));
    const slugOf = (id: string) => (personalIds.has(id) ? conceptSlug(id) : id);
    return {
      format: 'lume-pack',
      version: 1,
      concepts: personal.map(({ track, title, summary, prerequisites, id }) => ({
        slug: conceptSlug(id),
        track,
        title,
        summary,
        prerequisites: prerequisites.map(slugOf),
      })),
      questions: questions.map(({ conceptId, prompt, code, correctAnswer, wrongAnswers, explanation }) => ({
        conceptId: slugOf(conceptId),
        prompt,
        code,
        correctAnswer,
        wrongAnswers,
        explanation,
      })),
      // Only what the agent wrote; the learner's code and progress stay here.
      exercises: exercises.map(({ conceptId, language, title, prompt, starterCode, tests, hints }) => ({
        conceptId: slugOf(conceptId),
        language,
        title,
        prompt,
        starterCode,
        tests,
        hints,
      })),
      // What the agent wrote, oldest first so importing keeps the path's order; reading stays here.
      lessons: [...lessons]
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
        .map(({ conceptId, title, body, reason }) => ({ conceptId: slugOf(conceptId), title, body, reason })),
    };
  }

  // --- my data -------------------------------------------------------------

  async exportMyData(): Promise<MyDataExport> {
    const db = await this.db;
    const [profile, personalConcepts, questions, mastery, answers, journal, studyDays, exercises, lessons, notes] = await Promise.all([
      this.getProfile(),
      this.personalConcepts(),
      db.getAll('questions'),
      db.getAll('mastery'),
      db.getAll('answers'),
      db.getAll('journal'),
      db.getAll('studyDays'),
      db.getAll('exercises'),
      db.getAll('lessons'),
      db.getAllFromIndex('notes', 'byTime'),
    ]);
    return {
      format: 'lume-export',
      version: 1,
      exportedAt: this.now().toISOString(),
      profile,
      personalConcepts,
      questions,
      mastery,
      answers,
      journal,
      studyDays,
      agentTokens: [],
      exercises,
      lessons,
      notes,
    };
  }

  /** Erases everything but keeps the session, so the learner lands on a fresh start. */
  async deleteMyData(): Promise<void> {
    const stores = ['profile', 'concepts', 'questions', 'mastery', 'answers', 'journal', 'studyDays', 'exercises', 'lessons', 'notes'] as const;
    const tx = (await this.db).transaction(stores, 'readwrite');
    await Promise.all(stores.map((name) => tx.objectStore(name).clear()));
    await tx.done;
  }

  // --- live arrival ----------------------------------------------------------

  /** Nothing writes behind the app's back here: packs come in through the app, and Hoje refetches on focus. */
  subscribeToNewItems(): () => void {
    return () => {};
  }
}
