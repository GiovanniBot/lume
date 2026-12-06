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
  chosenAnswer: string;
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
