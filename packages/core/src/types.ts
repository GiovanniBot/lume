/** A calendar day as `YYYY-MM-DD`, always in the learner's timezone. */
export type Day = string;

/** An instant as an ISO 8601 string (UTC). */
export type Timestamp = string;

export const AREAS = ['js', 'ts', 'react', 'web', 'git', 'craft'] as const;
export type Area = (typeof AREAS)[number];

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
  area: Area;
  title: string;
  summary: string;
  /** Order inside the area, fundamentals first. */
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
