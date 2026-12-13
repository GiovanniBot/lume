/** A calendar day as `YYYY-MM-DD`, always in the learner's timezone. */
export type Day = string;

/** An instant as an ISO 8601 string (UTC). */
export type Timestamp = string;

/** The tracks of the curriculum, in the order the map lists them. See docs/CURRICULUM.md. */
export const TRACKS = [
  'web',
  'css',
  'js',
  'browser',
  'ts',
  'react',
  'git',
  'tools',
  'testing',
  'backend',
  'devops',
  'craft',
  'career',
] as const;
export type Track = (typeof TRACKS)[number];

/**
 * How far a concept goes. It describes the concept, never the learner:
 * `foundation` (other ideas build on it), `essential` (used all the time), `deep` (internals, edge cases).
 */
export const DEPTHS = ['foundation', 'essential', 'deep'] as const;
export type Depth = (typeof DEPTHS)[number];

/** The last chapter of every track, where the learner's personal concepts live. */
export const PERSONAL_CHAPTER = 'personal';
export const PERSONAL_CHAPTER_TITLE = 'Seus conceitos';

/** Leitner box: 0 = new or forgotten, 5 = well known. */
export type Box = 0 | 1 | 2 | 3 | 4 | 5;

export const QUESTION_SOURCES = ['agent', 'import'] as const;
export type QuestionSource = (typeof QUESTION_SOURCES)[number];

export const JOURNAL_KINDS = ['insight', 'difficulty', 'analogy', 'session'] as const;
export type JournalKind = (typeof JOURNAL_KINDS)[number];

export interface Concept {
  /** Slug. Personal concepts end with `.` plus 6 hex characters derived from the owner. */
  id: string;
  /** `null` for the global catalog; the learner's id for a personal concept. */
  ownerId: string | null;
  track: Track;
  /** Chapter id, unique inside the track; `PERSONAL_CHAPTER` for personal concepts. */
  chapter: string;
  title: string;
  summary: string;
  /** `null` for personal concepts. */
  depth: Depth | null;
  /** Order inside the track (across its chapters), fundamentals first. */
  position: number;
  prerequisites: string[];
}

export interface Profile {
  userId: string;
  displayName: string;
  /** How this person learns, written by their agent. */
  learningProfile: string;
  interests: string[];
  dailyGoal: number;
  /** `HH:MM`, or `null` when no reminder is wanted. */
  reminderTime: string | null;
  /** IANA timezone, e.g. `America/Sao_Paulo`. */
  timezone: string;
  /** Tracks the learner chose to focus on; `null` until they answer (or skip) the first question. */
  studyTracks: Track[] | null;
}

export interface Question {
  id: string;
  userId: string;
  conceptId: string;
  prompt: string;
  code: string | null;
  correctAnswer: string;
  wrongAnswers: string[];
  explanation: string;
  source: QuestionSource;
  createdAt: Timestamp;
  retiredAt: Timestamp | null;
}

export interface Mastery {
  userId: string;
  conceptId: string;
  box: Box;
  dueOn: Day;
  correctCount: number;
  wrongCount: number;
  lastQuestionId: string | null;
  lastReviewedAt: Timestamp | null;
}

export interface Answer {
  id: string;
  userId: string;
  /** `null` once the question itself was deleted. */
  questionId: string | null;
  conceptId: string;
  correct: boolean;
  /** `''` for "Não sei". */
  chosenAnswer: string;
  /** "Não sei": a wrong answer that means the concept was never learned (not a confusion). */
  dontKnow?: boolean;
  durationMs: number;
  answeredAt: Timestamp;
}

export interface JournalEntry {
  id: string;
  userId: string;
  conceptId: string | null;
  kind: JournalKind;
  text: string;
  /** True when the text is the learner's own words. */
  learnerWords: boolean;
  createdAt: Timestamp;
}

export interface StudyDay {
  userId: string;
  day: Day;
  reviews: number;
}

/** Personal token the MCP server uses. The secret itself is never stored, only its hash. */
export interface AgentToken {
  id: string;
  userId: string;
  name: string;
  createdAt: Timestamp;
  lastUsedAt: Timestamp | null;
  revokedAt: Timestamp | null;
}

/** Languages a coding exercise can be written in. Only JavaScript for now. */
export const EXERCISE_LANGUAGES = ['javascript'] as const;
export type ExerciseLanguage = (typeof EXERCISE_LANGUAGES)[number];

/** One test of a coding exercise: `code` is the body of an async function that receives `expect`. */
export interface ExerciseTest {
  /** The expected behaviour, in Portuguese, e.g. "soma dois números positivos". */
  name: string;
  code: string;
}

/**
 * A small coding exercise written by the learner's agent, with the learner's progress on it.
 * There is never a solution field: Lume does not hand out ready answers.
 */
export interface Exercise {
  id: string;
  userId: string;
  conceptId: string;
  language: ExerciseLanguage;
  title: string;
  /** Instructions in Portuguese: plain text with `inline code` and fenced code blocks. */
  prompt: string;
  starterCode: string;
  tests: ExerciseTest[];
  hints: string[];
  createdAt: Timestamp;
  retiredAt: Timestamp | null;
  /** The learner's latest code; `null` until they change the starter code. */
  code: string | null;
  /** How many times the learner ran the tests. */
  attempts: number;
  /** The first time every test passed. */
  passedAt: Timestamp | null;
  lastRunAt: Timestamp | null;
  /** Tests passed and total in the last run; `null` before the first run. */
  lastPassed: number | null;
  lastTotal: number | null;
}

/**
 * Why a lesson was written: `path` is the base of the next concept on the study path; `reinforcement` ("reforço")
 * is a base aimed at a confusion the learner showed by answering wrong.
 */
export const LESSON_REASONS = ['path', 'reinforcement'] as const;
export type LessonReason = (typeof LESSON_REASONS)[number];

/**
 * A lesson ("lição"): a short base explanation of one concept that the learner reads before the concept's coding
 * exercises, written by the learner's agent. At most one active lesson per concept: a new one retires the old.
 * The body is plain text with light markup: paragraphs separated by blank lines, `## Subtítulo` lines, `inline code`,
 * fenced code blocks (optionally ```js), `- ` bullet lists and `**negrito**`. No HTML, images or links.
 */
export interface Lesson {
  id: string;
  userId: string;
  conceptId: string;
  title: string;
  body: string;
  reason: LessonReason;
  createdAt: Timestamp;
  retiredAt: Timestamp | null;
  /** When the learner finished reading it; `null` while unread. Set by the learner only. */
  readAt: Timestamp | null;
}

/**
 * A note ("anotação"): a passage of a base the learner selected and kept, optionally with their own comment. The
 * learner writes it; the agent only reads the comments. Anchored to the lesson's text by block index and character
 * offsets (UTF-16, as the browser counts) inside that block's text; a passage across several blocks is anchored to
 * the first one (to the end of its text) and keeps the full text in `quote`. When the lesson is rewritten or
 * deleted, the note stays (`lessonId` becomes `null` once the lesson is gone) with its snapshot title.
 */
export interface Note {
  id: string;
  userId: string;
  conceptId: string;
  lessonId: string | null;
  /** The lesson's title when the note was made. */
  lessonTitle: string;
  quote: string;
  comment: string | null;
  block: number;
  startOffset: number;
  endOffset: number;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}
