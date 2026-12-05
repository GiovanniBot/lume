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
} as const;

/** Maximum lengths, in characters (Unicode code points, like Postgres `char_length`). */
export const TEXT_LIMITS = {
  displayName: 60,
  learningProfile: 4000,
  interest: 60,
  prompt: 600,
  code: 1200,
  answer: 300,
  explanation: 800,
  journalText: 1000,
  conceptTitle: 80,
  conceptSummary: 300,
  tokenName: 60,
} as const;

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
} as const;
