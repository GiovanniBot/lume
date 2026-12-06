import {
  COUNT_LIMITS,
  LIMITS,
  PERSONAL_CHAPTER,
  conceptSlug,
  localDay,
  profileUpdateSchema,
  type Concept,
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
      durationMs: Math.max(0, Math.round(review.durationMs)),
      answeredAt: now.toISOString(),
    });

    const mastery = nextMastery(await tx.objectStore('mastery').get(question.conceptId), question, review, today, now);
    if (mastery) await tx.objectStore('mastery').put(mastery);

    // Every answer counts towards the streak, repeats included (same rule as the database).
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

  // --- question packs ------------------------------------------------------

  async importPack(raw: unknown): Promise<ImportResult> {
    const plan = await planImport({
      raw,
      userId: LOCAL_USER.id,
      knownConcepts: await this.listConcepts(),
      activeQuestions: await this.listQuestions(),
      now: this.now(),
    });
    const tx = (await this.db).transaction(['concepts', 'questions'], 'readwrite');
    await Promise.all([
      ...plan.concepts.map((concept) => tx.objectStore('concepts').put(concept)),
      ...plan.questions.map((question) => tx.objectStore('questions').put(question)),
    ]);
    await tx.done;
    return { added: plan.questions.length, skipped: plan.skipped };
  }

  async exportPack(): Promise<QuestionPack> {
    const [questions, personal] = await Promise.all([this.listQuestions(), this.personalConcepts()]);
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
    };
  }

  // --- my data -------------------------------------------------------------

  async exportMyData(): Promise<MyDataExport> {
    const db = await this.db;
    const [profile, personalConcepts, questions, mastery, answers, journal, studyDays] = await Promise.all([
      this.getProfile(),
      this.personalConcepts(),
      db.getAll('questions'),
      db.getAll('mastery'),
      db.getAll('answers'),
      db.getAll('journal'),
      db.getAll('studyDays'),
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
    };
  }

  /** Erases everything but keeps the session, so the learner lands on a fresh start. */
  async deleteMyData(): Promise<void> {
    const stores = ['profile', 'concepts', 'questions', 'mastery', 'answers', 'journal', 'studyDays'] as const;
    const tx = (await this.db).transaction(stores, 'readwrite');
    await Promise.all(stores.map((name) => tx.objectStore(name).clear()));
    await tx.done;
  }
}
