/**
 * Every limit Lume enforces. The database enforces the same numbers with CHECK
 * constraints and triggers (see supabase/migrations); tests on both sides import
 * these values, so a change here that is not mirrored in SQL makes the tests fail.
 */
export const LIMITS = {
  /** Active (not retired) questions per concept per learner. */
  activeQuestionsPerConcept: 20,
  /** Active questions per learner. */
  activeQuestionsPerUser: 600,
  /** Questions created per clock hour per learner. */
  questionsCreatedPerHour: 40,
  /** Retired questions kept per learner; the oldest are deleted beyond this. */
  retiredQuestionsKept: 600,
  /** Personal concepts per learner. */
  personalConceptsPerUser: 50,
  /** Journal entries created per day (learner's timezone). */
  journalEntriesPerDay: 40,
  /** Journal entries kept per learner; the oldest are deleted beyond this. */
  journalEntriesKept: 500,
  /** Answers kept per learner; the oldest are deleted (mastery keeps the totals). */
  answersKept: 1000,
  /** Active (not revoked) agent tokens per learner. */
  activeAgentTokens: 5,
  /** Revoked agent tokens kept per learner, for the history list. */
  revokedAgentTokensKept: 20,
  /** Active (not retired) coding exercises per concept per learner. */
  activeExercisesPerConcept: 10,
  /** Active coding exercises per learner. */
  activeExercisesPerUser: 300,
  /** Coding exercises created per day (learner's timezone). */
  exercisesCreatedPerDay: 30,
  /** Retired exercises kept per learner (with the learner's code); the oldest are deleted beyond this. */
  retiredExercisesKept: 300,
  /** Active (not retired) lessons per learner; at most one per concept (a new one retires the old). */
  activeLessonsPerUser: 300,
  /** Lessons created per day (learner's timezone). */
  lessonsCreatedPerDay: 30,
  /** Retired lessons kept per learner; the oldest are deleted beyond this. */
  retiredLessonsKept: 300,
  /** Notes ("anotações": passages the learner kept from the bases) per learner. */
  notesPerUser: 1000,
  /** Notes created per day (learner's timezone). */
  notesCreatedPerDay: 100,
} as const;

/** Maximum lengths, in characters (Unicode code points, like Postgres `char_length`). */
export const TEXT_LIMITS = {
  displayName: 60,
  learningProfile: 4000,
  interest: 60,
  prompt: 600,
  code: 1200,
  answer: 300,
  explanation: 2000,
  journalText: 1000,
  conceptTitle: 80,
  conceptSummary: 300,
  tokenName: 60,
  exerciseTitle: 120,
  /** The exercise statement (plain text with `inline code` and fenced code blocks). */
  exercisePrompt: 4000,
  starterCode: 4000,
  /** A test's name: the expected behaviour, in Portuguese. */
  exerciseTestName: 160,
  exerciseTestCode: 2000,
  exerciseHint: 300,
  /** The learner's own code, saved so they can continue later. */
  exerciseCode: 20000,
  lessonTitle: 120,
  /** A lesson's text (plain text with light markup; see LESSON_BODY_MIN for the minimum). */
  lessonBody: 6000,
  /** The passage of a base the learner kept in a note. */
  noteQuote: 1000,
  /** The learner's own comment on a note. */
  noteComment: 1000,
} as const;

/** A lesson's text needs at least this many characters: a base explanation, not a one-liner. */
export const LESSON_BODY_MIN = 200;

export const COUNT_LIMITS = {
  wrongAnswersMin: 4,
  wrongAnswersMax: 12,
  interestsMax: 12,
  prerequisitesMax: 10,
  dailyGoalMin: 3,
  dailyGoalMax: 20,
  dailyGoalDefault: 10,
  /** Options shown in a review: the correct answer plus wrong ones. */
  optionsShown: 5,
  exerciseTestsMin: 1,
  exerciseTestsMax: 20,
  exerciseHintsMax: 3,
} as const;

/**
 * How many unsolved exercises the agent keeps ready for the learner. Not a database limit: the agent only acts
 * when the learner talks to it, so it prepares a few ahead (ler_contexto shows the count against this target).
 */
export const EXERCISE_STOCK_TARGET = 3;

/**
 * How many concepts the agent keeps ready ahead on the study path (a lesson plus its exercises each). Not a
 * database limit: ler_contexto shows how many path concepts still have something to do against this target.
 */
export const PATH_STOCK_TARGET = 3;
