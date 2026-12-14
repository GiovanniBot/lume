import {
  TEXT_LIMITS,
  exerciseRunSchema,
  journalEntryInputSchema,
  localDay,
  noteCommentSchema,
  noteInputSchema,
  profileUpdateSchema,
  type ExerciseRun,
  type JournalEntryInput,
  type NoteInput,
  type ProfileUpdate,
} from '@lume/core';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Database } from './database';
import {
  UserFacingError,
  type CloudAuth,
  type CloudOAuth,
  type CloudDataStore,
  type MyDataExport,
  type NewItem,
  type ReviewInput,
  type SessionUser,
} from '../DataStore';
import { loadCatalog } from '../catalog';
import { deviceTimeZone, nextMastery } from '../review';
import { authError, dataError, oauthError, unwrap } from './errors';
import { subscribeNewItems } from './realtime';
import {
  fromMastery,
  fromProfileUpdate,
  toAgentToken,
  toAnswer,
  toConcept,
  toExercise,
  toJournalEntry,
  toLesson,
  toMastery,
  toNote,
  toProfile,
  toQuestion,
  toStudyDay,
} from './rows';

/** A uuid; anything else cannot be a row id, and Postgres would answer with a type error. */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const TOKEN_COLUMNS = 'id, user_id, name, created_at, last_used_at, revoked_at';

/** Question ids per request in `answeredQuestionIds`, to keep the URL short. */
const ANSWERED_CHUNK = 100;

/**
 * Data in Supabase. Every query runs with the learner's JWT, so row level security
 * (supabase/migrations) decides what is visible; the client never filters by user itself.
 */
export class SupabaseStore implements CloudDataStore {
  readonly mode = 'cloud';
  private readonly client: SupabaseClient<Database>;

  readonly project: { url: string; anonKey: string };

  constructor(url: string, anonKey: string) {
    this.client = createClient<Database>(url, anonKey, { auth: { flowType: 'pkce', persistSession: true } });
    this.project = { url, anonKey };
  }

  // --- session -------------------------------------------------------------

  async getUser(): Promise<SessionUser | null> {
    const { data } = await this.client.auth.getSession();
    const user = data.session?.user;
    return user ? { id: user.id, email: user.email ?? null } : null;
  }

  onUserChange(listener: (user: SessionUser | null) => void): () => void {
    const { data } = this.client.auth.onAuthStateChange((_event, session) => {
      listener(session?.user ? { id: session.user.id, email: session.user.email ?? null } : null);
    });
    return () => data.subscription.unsubscribe();
  }

  async signOut(): Promise<void> {
    await this.client.auth.signOut();
  }

  readonly auth: CloudAuth = {
    signIn: async (email, password) => {
      const { error } = await this.client.auth.signInWithPassword({ email, password });
      if (error) throw authError(error);
    },
    signUp: async (email, password, displayName) => {
      const { data, error } = await this.client.auth.signUp({
        email,
        password,
        options: {
          // Read by the signup trigger to fill the profile.
          data: { display_name: displayName, timezone: deviceTimeZone() },
          emailRedirectTo: `${window.location.origin}/hoje`,
        },
      });
      if (error) throw authError(error);
      return { needsConfirmation: data.session === null };
    },
    signInWithGoogle: async (returnTo = '/hoje') => {
      const { error } = await this.client.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: `${window.location.origin}${returnTo}` },
      });
      if (error) throw authError(error);
    },
    sendPasswordReset: async (email) => {
      const { error } = await this.client.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/nova-senha`,
      });
      if (error) throw authError(error);
    },
    updatePassword: async (password) => {
      const { error } = await this.client.auth.updateUser({ password });
      if (error) throw authError(error);
    },
  };

  // --- OAuth consent (ChatGPT, Claude, … connecting by URL) -----------------

  readonly oauth: CloudOAuth = {
    getAuthorization: async (authorizationId) => {
      const { data, error } = await this.client.auth.oauth.getAuthorizationDetails(authorizationId);
      if (error || !data) throw oauthError();
      // Already allowed before: Supabase answers with where to go instead of the details.
      if (!('authorization_id' in data)) return { kind: 'redirect', url: data.redirect_url };
      return {
        kind: 'consent',
        request: {
          authorizationId: data.authorization_id,
          clientName: data.client.name,
          redirectUri: data.redirect_uri,
          scope: data.scope,
        },
      };
    },
    approve: async (authorizationId) => {
      // skipBrowserRedirect: the screen redirects itself, after showing that it is leaving.
      const { data, error } = await this.client.auth.oauth.approveAuthorization(authorizationId, { skipBrowserRedirect: true });
      if (error || !data) throw oauthError();
      return data.redirect_url;
    },
    deny: async (authorizationId) => {
      const { data, error } = await this.client.auth.oauth.denyAuthorization(authorizationId, { skipBrowserRedirect: true });
      if (error || !data) throw oauthError();
      return data.redirect_url;
    },
  };

  // --- reads ---------------------------------------------------------------

  async listConcepts() {
    // The global catalog ships with the app (and a select stops at 1000 rows), so only the learner's
    // personal concepts come from the database.
    const [{ CONCEPT_CATALOG }, rows] = await Promise.all([
      loadCatalog(),
      this.client.from('concepts').select('*').not('owner_id', 'is', null).order('position'),
    ]);
    return [...CONCEPT_CATALOG, ...unwrap(rows).map(toConcept)];
  }

  async listQuestions() {
    const rows = unwrap(await this.client.from('questions').select('*').is('retired_at', null));
    return rows.map(toQuestion);
  }

  async listMastery() {
    return unwrap(await this.client.from('mastery').select('*')).map(toMastery);
  }

  async listStudyDays() {
    return unwrap(await this.client.from('study_days').select('*')).map(toStudyDay);
  }

  async getProfile() {
    return toProfile(unwrap(await this.client.from('profiles').select('*').single()));
  }

  async updateProfile(update: ProfileUpdate) {
    const parsed = profileUpdateSchema.safeParse(update);
    if (!parsed.success) throw new UserFacingError(parsed.error.issues[0]?.message ?? 'Confira os campos.');
    const user = await this.requireUser();
    const row = await this.client
      .from('profiles')
      .update(fromProfileUpdate(parsed.data))
      .eq('user_id', user.id)
      .select('*')
      .single();
    return toProfile(unwrap(row));
  }

  // --- review --------------------------------------------------------------

  async recordReview(review: ReviewInput): Promise<void> {
    const [question, profile] = await Promise.all([
      this.client.from('questions').select('*').eq('id', review.questionId).single(),
      this.getProfile(),
    ]);
    const current = toQuestion(unwrap(question));

    // The answers trigger fills concept_id and counts the study day for the streak.
    const { error } = await this.client.from('answers').insert({
      question_id: review.questionId,
      correct: review.correct,
      chosen_answer: review.chosenAnswer,
      ...(review.dontKnow ? { dont_know: true } : {}),
      duration_ms: Math.max(0, Math.round(review.durationMs)),
    });
    if (error) throw dataError(error);

    const masteryRow = await this.client
      .from('mastery')
      .select('*')
      .eq('concept_id', current.conceptId)
      .maybeSingle();
    if (masteryRow.error) throw dataError(masteryRow.error);
    const now = new Date();
    const next = nextMastery(
      masteryRow.data ? toMastery(masteryRow.data) : undefined,
      current,
      review,
      localDay(now, profile.timezone),
      now,
    );
    if (!next) return;
    // Insert the first time, update after. An upsert would also rewrite concept_id, which the learner may not
    // update (the column grant leaves it out), so Postgres refused every second answer of a concept.
    if (masteryRow.data) {
      const { concept_id: conceptId, ...changes } = fromMastery(next);
      const update = await this.client.from('mastery').update(changes).eq('concept_id', conceptId);
      if (update.error) throw dataError(update.error);
    } else {
      const insert = await this.client.from('mastery').insert(fromMastery(next));
      if (insert.error) throw dataError(insert.error);
    }
  }

  async answeredQuestionIds(questionIds: readonly string[]): Promise<string[]> {
    const answered = new Set<string>();
    // In chunks: the ids travel in the URL.
    for (let start = 0; start < questionIds.length; start += ANSWERED_CHUNK) {
      const chunk = questionIds.slice(start, start + ANSWERED_CHUNK);
      const rows = unwrap(await this.client.from('answers').select('question_id').in('question_id', chunk));
      for (const { question_id: id } of rows) if (id !== null) answered.add(id);
    }
    return [...answered];
  }

  // --- coding exercises ----------------------------------------------------

  async listExercises(options: { includeRetired?: boolean } = {}) {
    const query = this.client.from('exercises').select('*');
    const rows = unwrap(await (options.includeRetired ? query : query.is('retired_at', null)).order('created_at'));
    return rows.map(toExercise);
  }

  async getExercise(id: string) {
    // Not a uuid: it cannot exist, and Postgres would answer with a type error.
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return null;
    const row = unwrap(await this.client.from('exercises').select('*').eq('id', id).maybeSingle());
    return row ? toExercise(row) : null;
  }

  async saveExerciseCode(id: string, code: string) {
    if (code.length > TEXT_LIMITS.exerciseCode) {
      throw new UserFacingError(`Seu código passou de ${TEXT_LIMITS.exerciseCode} caracteres e não foi salvo.`);
    }
    const { error } = await this.client.from('exercises').update({ code }).eq('id', id);
    if (error) throw dataError(error);
  }

  async recordExerciseRun(run: ExerciseRun) {
    const parsed = exerciseRunSchema.safeParse(run);
    if (!parsed.success) throw new UserFacingError(parsed.error.issues[0]?.message ?? 'Não deu para salvar o resultado.');
    const { exerciseId, code, passed, total } = parsed.data;
    const current = await this.getExercise(exerciseId);
    if (!current) throw new UserFacingError('Esse exercício não existe mais.');
    const now = new Date().toISOString();
    const row = await this.client
      .from('exercises')
      .update({
        code,
        attempts: current.attempts + 1,
        last_run_at: now,
        last_passed: passed,
        last_total: total,
        // The database keeps the first pass; sending one only when every test passed.
        passed_at: passed === total ? now : null,
      })
      .eq('id', exerciseId)
      .select('*')
      .single();
    return toExercise(unwrap(row));
  }

  // --- lessons ---------------------------------------------------------------

  async listLessons(options: { includeRetired?: boolean } = {}) {
    const query = this.client.from('lessons').select('*');
    const rows = unwrap(await (options.includeRetired ? query : query.is('retired_at', null)).order('created_at'));
    return rows.map(toLesson);
  }

  async getLesson(id: string) {
    // Not a uuid: it cannot exist, and Postgres would answer with a type error.
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return null;
    const row = unwrap(await this.client.from('lessons').select('*').eq('id', id).maybeSingle());
    return row ? toLesson(row) : null;
  }

  async markLessonRead(id: string) {
    if (!(await this.getLesson(id))) throw new UserFacingError('Essa lição não existe mais.');
    // The database keeps the first reading and stamps it with its own clock.
    const row = await this.client.from('lessons').update({ read_at: new Date().toISOString() }).eq('id', id).select('*').single();
    return toLesson(unwrap(row));
  }

  // --- study diary -----------------------------------------------------------

  async addJournalEntries(entries: readonly JournalEntryInput[]) {
    const parsed = entries.map((entry) => journalEntryInputSchema.safeParse(entry));
    const invalid = parsed.find((result) => !result.success);
    if (invalid && !invalid.success) throw new UserFacingError(invalid.error.issues[0]?.message ?? 'Confira as anotações.');
    const rows = parsed.flatMap((result) =>
      result.success
        ? [{ concept_id: result.data.conceptId, kind: result.data.kind, text: result.data.text, learner_words: result.data.learnerWords }]
        : [],
    );
    if (rows.length === 0) return;
    // One statement: the triggers check the concept and the daily count, and all the rows go in or none does.
    const { error } = await this.client.from('journal').insert(rows);
    if (error) throw dataError(error);
  }

  async listJournal(options: { conceptId?: string; limit?: number } = {}) {
    let query = this.client.from('journal').select('*');
    if (options.conceptId !== undefined) query = query.eq('concept_id', options.conceptId);
    query = query.order('created_at', { ascending: false });
    if (options.limit !== undefined) query = query.limit(options.limit);
    return unwrap(await query).map(toJournalEntry);
  }

  async deleteJournalEntry(id: string) {
    if (!UUID.test(id)) return;
    // RLS (journal_delete) limits this to the learner's own rows.
    const { error } = await this.client.from('journal').delete().eq('id', id);
    if (error) throw dataError(error);
  }

  // --- notes -----------------------------------------------------------------

  async listNotes(options: { conceptId?: string; lessonId?: string } = {}) {
    if (options.lessonId !== undefined && !UUID.test(options.lessonId)) return [];
    let query = this.client.from('notes').select('*');
    if (options.conceptId !== undefined) query = query.eq('concept_id', options.conceptId);
    if (options.lessonId !== undefined) query = query.eq('lesson_id', options.lessonId);
    const rows = unwrap(await query.order('created_at', { ascending: false }).order('id', { ascending: false }));
    return rows.map(toNote);
  }

  async addNote(input: NoteInput) {
    const parsed = noteInputSchema.safeParse(input);
    if (!parsed.success) throw new UserFacingError(parsed.error.issues[0]?.message ?? 'Não deu para guardar esse trecho.');
    const note = parsed.data;
    // The database takes the lesson's concept and title, checks the limits and stamps the times.
    const row = await this.client
      .from('notes')
      .insert({
        concept_id: note.conceptId,
        lesson_id: note.lessonId,
        lesson_title: note.lessonTitle,
        quote: note.quote,
        comment: note.comment,
        block: note.block,
        start_offset: note.startOffset,
        end_offset: note.endOffset,
      })
      .select('*')
      .single();
    return toNote(unwrap(row));
  }

  async updateNoteComment(id: string, comment: string | null) {
    const parsed = noteCommentSchema.safeParse(comment);
    if (!parsed.success) throw new UserFacingError(parsed.error.issues[0]?.message ?? 'Confira o comentário.');
    if (!UUID.test(id)) throw new UserFacingError('Essa anotação não existe mais.');
    const { data, error } = await this.client.from('notes').update({ comment: parsed.data }).eq('id', id).select('*').maybeSingle();
    if (error) throw dataError(error);
    if (!data) throw new UserFacingError('Essa anotação não existe mais.');
    return toNote(data);
  }

  async deleteNote(id: string) {
    if (!UUID.test(id)) return;
    const { error } = await this.client.from('notes').delete().eq('id', id);
    if (error) throw dataError(error);
  }

  // --- agent tokens --------------------------------------------------------

  async listAgentTokens() {
    const rows = await this.client
      .from('agent_tokens')
      .select(TOKEN_COLUMNS)
      .order('created_at', { ascending: false });
    return unwrap(rows).map(toAgentToken);
  }

  async createAgentToken(name: string) {
    return unwrap(await this.client.rpc('create_agent_token', { name }));
  }

  async revokeAgentToken(id: string) {
    const { error } = await this.client.from('agent_tokens').update({ revoked_at: new Date().toISOString() }).eq('id', id);
    if (error) throw dataError(error);
  }

  // --- my data -------------------------------------------------------------

  async exportMyData(): Promise<MyDataExport> {
    const user = await this.requireUser();
    const [profile, concepts, questions, mastery, answers, journal, studyDays, agentTokens, exercises, lessons, notes] = await Promise.all([
      this.getProfile(),
      this.client.from('concepts').select('*').eq('owner_id', user.id),
      this.client.from('questions').select('*'),
      this.listMastery(),
      this.client.from('answers').select('*').order('answered_at'),
      this.client.from('journal').select('*').order('created_at'),
      this.listStudyDays(),
      this.listAgentTokens(),
      this.client.from('exercises').select('*').order('created_at'),
      this.client.from('lessons').select('*').order('created_at'),
      this.client.from('notes').select('*').order('created_at'),
    ]);
    return {
      format: 'lume-export',
      version: 1,
      exportedAt: new Date().toISOString(),
      profile,
      personalConcepts: unwrap(concepts).map(toConcept),
      questions: unwrap(questions).map(toQuestion),
      mastery,
      answers: unwrap(answers).map(toAnswer),
      journal: unwrap(journal).map(toJournalEntry),
      studyDays,
      agentTokens,
      exercises: unwrap(exercises).map(toExercise),
      lessons: unwrap(lessons).map(toLesson),
      notes: unwrap(notes).map(toNote),
    };
  }

  async deleteMyData(): Promise<void> {
    const { error } = await this.client.rpc('delete_my_data');
    if (error) throw dataError(error);
  }

  // --- live arrival ----------------------------------------------------------

  subscribeToNewItems(listener: (item: NewItem) => void): () => void {
    let stop: (() => void) | null = null;
    let stopped = false;
    void this.getUser().then((user) => {
      if (user && !stopped) stop = subscribeNewItems(this.client, user.id, listener);
    });
    return () => {
      stopped = true;
      stop?.();
    };
  }

  private async requireUser(): Promise<SessionUser> {
    const user = await this.getUser();
    if (!user) throw new UserFacingError('Sua sessão terminou. Entre de novo.');
    return user;
  }
}
