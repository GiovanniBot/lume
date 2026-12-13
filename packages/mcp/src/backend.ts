import type {
  Box,
  ConceptInput,
  Depth,
  ExerciseInput,
  ExerciseSummary,
  JournalEntryInput,
  JournalKind,
  LessonInput,
  LessonReason,
  PathConceptSummary,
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
  /** The wrong option picked; `''` when the learner answered "Não sei". */
  chosenAnswer: string;
  /** "Não sei": never learned (teach from the start), not a confusion. Missing from servers that predate it. */
  dontKnow?: boolean;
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

/** A lesson as the agent sees it: what it wrote, plus whether the learner read it. */
export interface AgentLesson {
  id: string;
  conceptId: string;
  title: string;
  /** The text; only when the lessons of a single concept were asked for (`null` in a listing of all of them). */
  body: string | null;
  bodyLength: number;
  reason: LessonReason;
  createdAt: string | null;
  /** When the learner finished reading it; always `null` in local mode, where reading stays in the app. */
  readAt: string | null;
}

/** A concept the learner keeps getting wrong ("reforço"), from their review answers. */
export interface AgentReinforcement {
  conceptId: string;
  /** Wrong answers in the last 14 days (0 when only the latest answer, an older one, was wrong). */
  wrongCount: number;
  /** How many of those were "Não sei" (never learned). Missing from servers that predate it. */
  dontKnowCount?: number;
  lastWrongAt: string;
  /** The wrong options chosen most, up to 3: where the confusion is ("Não sei" picks no option, so it is left out). */
  topWrongAnswers: string[];
  /** The concept's active lesson, if any: when it was written and why. */
  lessonCreatedAt: string | null;
  lessonReason: LessonReason | null;
  /** Active exercises of the concept not solved yet. */
  openExercises: number;
}

/**
 * A note the learner kept from a base, with their own comment (only notes with a comment reach the agent). The
 * passage and the comment come cut at 101 and 201 characters, so a longer text shows as cut.
 */
export interface AgentNote {
  conceptId: string;
  lessonTitle: string;
  quote: string;
  comment: string;
  createdAt: string;
}

/** The shape `agent_get_context` returns (camelCase JSON), shared by both backends. */
export interface AgentContext {
  profile: AgentProfile;
  concepts: AgentConcept[];
  recentMistakes: AgentMistake[];
  journal: AgentJournalEntry[];
  /** Per concept with exercises. Missing from servers that predate exercises. */
  exercises?: ExerciseSummary[];
  /** Per concept on the study path, in path order. Missing from servers that predate lessons. */
  path?: PathConceptSummary[];
  /** Concepts to reinforce, most errors first. Missing from servers that predate lessons; empty in local mode. */
  reinforcement?: AgentReinforcement[];
  /** The latest notes with a comment, newest first. Missing from servers that predate notes and in local mode. */
  notes?: AgentNote[];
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
  /** Active lessons, of one concept or (without it) all of them; the body only for one concept. */
  listLessons(conceptId?: string): Promise<AgentLesson[]>;
  /** Returns the new lesson's id. A lesson already active for the concept is retired. */
  createLesson(lesson: LessonInput): Promise<string>;
  retireLesson(lessonId: string): Promise<void>;
}

/** An error whose message is already written for the agent (Portuguese, says what to do). */
export class AgentError extends Error {
  override name = 'AgentError';
}
