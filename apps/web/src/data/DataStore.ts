import type {
  AgentToken,
  Answer,
  Concept,
  Exercise,
  ExerciseRun,
  JournalEntry,
  JournalEntryInput,
  Lesson,
  Mastery,
  Note,
  NoteInput,
  Profile,
  ProfileUpdate,
  Question,
  QuestionPack,
  StudyDay,
} from '@lume/core';

export interface SessionUser {
  id: string;
  email: string | null;
}

/** One answered question in the daily review. */
export interface ReviewInput {
  questionId: string;
  correct: boolean;
  /** `''` for "Não sei". */
  chosenAnswer: string;
  /** "Não sei": saved and scheduled as a wrong answer, flagged so the agent teaches it from the start. */
  dontKnow?: boolean;
  durationMs: number;
  /**
   * Another question on a concept already answered in this session ("Responder as novas"): logged, but it doesn't
   * move the box (it only becomes the concept's last question, so the next review asks a different one).
   */
  extra?: boolean;
}

/** "Exportar meus dados": everything Lume keeps about the learner, as one JSON file. */
export interface MyDataExport {
  format: 'lume-export';
  version: 1;
  exportedAt: string;
  profile: Profile;
  personalConcepts: Concept[];
  /** All questions, retired ones included. */
  questions: Question[];
  mastery: Mastery[];
  answers: Answer[];
  journal: JournalEntry[];
  studyDays: StudyDay[];
  agentTokens: AgentToken[];
  /** All coding exercises, retired ones included, with the learner's code and progress. */
  exercises: Exercise[];
  /** All lessons, retired ones included, with when the learner read them. */
  lessons: Lesson[];
  /** The passages the learner kept from the bases, with their comments. */
  notes: Note[];
}

export interface ImportResult {
  added: number;
  /** Coding exercises added. */
  exercises: number;
  /** Lessons added (each replaces the concept's previous lesson, if any). */
  lessons: number;
  /** Questions already present (same concept, prompt and answer). */
  skipped: number;
}

/** A question, exercise or lesson that just arrived (the agent wrote it while the app was open). */
export type NewItem =
  | { kind: 'question'; question: Question }
  | { kind: 'exercise'; exercise: Exercise }
  | { kind: 'lesson'; lesson: Lesson };

/** What every screen can rely on, whatever the data mode. */
interface BaseStore {
  getUser(): Promise<SessionUser | null>;
  /** Called whenever the signed-in user changes. Returns an unsubscribe function. */
  onUserChange(listener: (user: SessionUser | null) => void): () => void;
  signOut(): Promise<void>;

  /** The global catalog plus the learner's personal concepts. */
  listConcepts(): Promise<Concept[]>;
  /** Active (not retired) questions. */
  listQuestions(): Promise<Question[]>;
  listMastery(): Promise<Mastery[]>;
  listStudyDays(): Promise<StudyDay[]>;

  getProfile(): Promise<Profile>;
  updateProfile(update: ProfileUpdate): Promise<Profile>;

  recordReview(review: ReviewInput): Promise<void>;
  /** Which of these questions have at least one answer, from any device (so they stop being new here too). */
  answeredQuestionIds(questionIds: readonly string[]): Promise<string[]>;

  /** Active (not retired) coding exercises; with `includeRetired`, every one the learner ever had. */
  listExercises(options?: { includeRetired?: boolean }): Promise<Exercise[]>;
  /** One exercise, retired or not; `null` when it does not exist (any more). */
  getExercise(id: string): Promise<Exercise | null>;
  /** Autosave of the learner's code, so they can continue later. */
  saveExerciseCode(id: string, code: string): Promise<void>;
  /** Saves a run of the tests (and the code that ran) and returns the updated exercise. */
  recordExerciseRun(run: ExerciseRun): Promise<Exercise>;

  /** Active (not retired) lessons, at most one per concept; with `includeRetired`, every one the learner ever had. */
  listLessons(options?: { includeRetired?: boolean }): Promise<Lesson[]>;
  /** One lesson, retired or not; `null` when it does not exist (any more). */
  getLesson(id: string): Promise<Lesson | null>;
  /** Marks a lesson read (the first reading is kept) and returns it updated. */
  markLessonRead(id: string): Promise<Lesson>;

  /**
   * Adds notes to the study diary (the ones the learner approved after "Guardar o que aprendi"), all or none.
   * Same rules as the agent's `anotar_no_diario`: the diary's text limit and its daily count.
   */
  addJournalEntries(entries: readonly JournalEntryInput[]): Promise<void>;
  /** The study diary, newest first; with `conceptId`, only that concept's notes. */
  listJournal(options?: { conceptId?: string; limit?: number }): Promise<JournalEntry[]>;
  /** Removes one diary entry, so the agent stops reading it. */
  deleteJournalEntry(id: string): Promise<void>;

  /** Notes ("anotações"), newest first; with `conceptId` or `lessonId`, only that concept's or lesson's. */
  listNotes(options?: { conceptId?: string; lessonId?: string }): Promise<Note[]>;
  /** Keeps a passage of a base (and an optional comment) and returns the saved note. */
  addNote(input: NoteInput): Promise<Note>;
  /** Changes (or, with `null` or blank text, removes) a note's comment and returns the note. */
  updateNoteComment(id: string, comment: string | null): Promise<Note>;
  deleteNote(id: string): Promise<void>;

  exportMyData(): Promise<MyDataExport>;
  deleteMyData(): Promise<void>;

  /**
   * Live arrival of what the learner's agent writes, while signed in. Cloud mode listens to Supabase
   * Realtime; local mode has nothing to listen to (Hoje refetches on focus instead). Returns a stop function.
   */
  subscribeToNewItems(listener: (item: NewItem) => void): () => void;
}

/** "Modo local": no account, data in this browser's IndexedDB. */
export interface LocalDataStore extends BaseStore {
  mode: 'local';
  /** "Experimentar sem conta". */
  startLocalSession(): Promise<void>;
  importPack(pack: unknown): Promise<ImportResult>;
  exportPack(): Promise<QuestionPack>;
}

export interface CloudAuth {
  signIn(email: string, password: string): Promise<void>;
  /** Resolves `needsConfirmation: true` when Supabase asks the learner to confirm the e-mail first. */
  signUp(email: string, password: string, displayName: string): Promise<{ needsConfirmation: boolean }>;
  /** `returnTo`: the in-app path to land on after Google (default `/hoje`), e.g. the consent screen. */
  signInWithGoogle(returnTo?: string): Promise<void>;
  sendPasswordReset(email: string): Promise<void>;
  updatePassword(password: string): Promise<void>;
}

/** An app (ChatGPT, Claude, …) asking to act on the learner's Lume, from Supabase's OAuth server. */
export interface OAuthRequest {
  authorizationId: string;
  /** As the app registered itself; may be empty. */
  clientName: string;
  /** Where the learner goes back after deciding. */
  redirectUri: string;
  scope: string;
}

/** A pending request to show on the consent screen, or the address to go to when it was already allowed. */
export type OAuthAuthorization = { kind: 'consent'; request: OAuthRequest } | { kind: 'redirect'; url: string };

/** The consent screen's side of the OAuth flow (`/oauth/consentir`). Each method returns where to go next. */
export interface CloudOAuth {
  getAuthorization(authorizationId: string): Promise<OAuthAuthorization>;
  approve(authorizationId: string): Promise<string>;
  deny(authorizationId: string): Promise<string>;
}

/** Supabase: Auth + Postgres with row level security. */
export interface CloudDataStore extends BaseStore {
  mode: 'cloud';
  auth: CloudAuth;
  oauth: CloudOAuth;
  /** The project's public URL and anon key, for the agent's configuration (both are public). */
  readonly project: { url: string; anonKey: string };
  listAgentTokens(): Promise<AgentToken[]>;
  /** Returns the token itself. It is shown once and never stored in clear. */
  createAgentToken(name: string): Promise<string>;
  revokeAgentToken(id: string): Promise<void>;
}

export type DataStore = LocalDataStore | CloudDataStore;

/** An error whose message is already written for the learner (pt-BR). */
export class UserFacingError extends Error {
  override name = 'UserFacingError';
}
