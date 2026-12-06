import type {
  Box,
  ConceptInput,
  Depth,
  ExerciseInput,
  ExerciseSummary,
  JournalEntryInput,
  JournalKind,
  QuestionInput,
  Track,
} from '@lume/core';

/** A concept as the agent sees it: catalog or personal, with the learner's progress. */
export interface AgentConcept {
  id: string;
  track: Track;
  /** Chapter id inside the track; `PERSONAL_CHAPTER` for personal concepts. */
  chapter: string;
  /** `null` for personal concepts. */
  depth: Depth | null;
  title: string;
  summary: string;
  personal: boolean;
  prerequisites: string[];
  activeQuestions: number;
  /** `null` when the learner never reviewed it (or in local mode, where results stay in the app). */
  box: Box | null;
  dueOn: string | null;
  correctCount: number;
  wrongCount: number;
}

export interface AgentQuestion extends QuestionInput {
  id: string;
  createdAt: string | null;
}

export interface AgentMistake {
  conceptId: string;
  prompt: string;
  correctAnswer: string;
  chosenAnswer: string;
  answeredAt: string;
}

export interface AgentJournalEntry {
  id: string;
  conceptId: string | null;
  kind: JournalKind;
  text: string;
  learnerWords: boolean;
  createdAt: string;
}

export interface AgentProfile {
  displayName: string;
  learningProfile: string;
  interests: string[];
  dailyGoal: number;
  timezone: string;
  /** Tracks the learner chose to focus on; `null` until they answer (or skip) the question in the app. */
  studyTracks: Track[] | null;
}

/** A coding exercise as the agent sees it: what it wrote, plus how the learner is doing (never a solution). */
export interface AgentExercise extends ExerciseInput {
  id: string;
  createdAt: string | null;
  /** The learner's latest code; `null` until they change the starter code (and always in local mode). */
  code: string | null;
  attempts: number;
  passedAt: string | null;
  lastRunAt: string | null;
  lastPassed: number | null;
  lastTotal: number | null;
}

/** The shape `agent_get_context` returns (camelCase JSON), shared by both backends. */
export interface AgentContext {
  profile: AgentProfile;
  concepts: AgentConcept[];
  recentMistakes: AgentMistake[];
  journal: AgentJournalEntry[];
  /** Per concept with exercises. Missing from servers that predate exercises. */
  exercises?: ExerciseSummary[];
  limits: Record<string, number>;
}

export interface ProfilePatch {
  learningProfile?: string | undefined;
  interests?: string[] | undefined;
  studyTracks?: Track[] | undefined;
}

/**
 * Where the tools read and write. `cloud` talks to the learner's Lume through the agent RPCs;
 * `local` works on a pack file the learner imports in the app.
 */
export interface Backend {
  readonly mode: 'cloud' | 'local';
  getContext(): Promise<AgentContext>;
  listConcepts(): Promise<AgentConcept[]>;
  listQuestions(conceptId: string): Promise<AgentQuestion[]>;
  /** All or nothing. Returns the new question ids. */
  createQuestions(questions: QuestionInput[]): Promise<string[]>;
  retireQuestion(questionId: string): Promise<void>;
  /** Returns the new concept's id. */
  addConcept(concept: ConceptInput): Promise<string>;
  addJournal(entry: JournalEntryInput): Promise<string>;
  updateProfile(patch: ProfilePatch): Promise<void>;
  /** Active exercises, of one concept or (without it) all of them, with the learner's progress. */
  listExercises(conceptId?: string): Promise<AgentExercise[]>;
  /** All or nothing. Returns the new exercise ids. */
  createExercises(exercises: ExerciseInput[]): Promise<string[]>;
  retireExercise(exerciseId: string): Promise<void>;
}

/** An error whose message is already written for the agent (Portuguese, says what to do). */
export class AgentError extends Error {
  override name = 'AgentError';
}
