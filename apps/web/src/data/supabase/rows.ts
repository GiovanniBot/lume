import type {
  AgentToken,
  Answer,
  Box,
  Concept,
  Depth,
  Exercise,
  ExerciseLanguage,
  ExerciseTest,
  JournalEntry,
  JournalKind,
  Lesson,
  LessonReason,
  Mastery,
  Note,
  Profile,
  ProfileUpdate,
  Question,
  QuestionSource,
  StudyDay,
  Track,
} from '@lume/core';

// Row shapes as Postgres returns them (snake_case), and their mapping to the app's types.
// Written by hand while there is no Supabase project to run `supabase gen types` against.
// (`type` rather than `interface`: supabase-js needs rows assignable to Record<string, unknown>.)

export type ConceptRow = {
  id: string;
  owner_id: string | null;
  track: Track;
  chapter: string;
  title: string;
  summary: string;
  depth: Depth | null;
  position: number;
  prerequisites: string[];
};

export type ProfileRow = {
  user_id: string;
  display_name: string;
  learning_profile: string;
  interests: string[];
  daily_goal: number;
  /** Postgres `time` comes back as `HH:MM:SS`. */
  reminder_time: string | null;
  timezone: string;
  /** `null` until the learner answers (or skips) "O que você quer estudar?". */
  study_tracks: Track[] | null;
};

export type QuestionRow = {
  id: string;
  user_id: string;
  concept_id: string;
  prompt: string;
  code: string | null;
  correct_answer: string;
  wrong_answers: string[];
  explanation: string;
  source: QuestionSource;
  created_at: string;
  retired_at: string | null;
};

export type ExerciseRow = {
  id: string;
  user_id: string;
  concept_id: string;
  language: ExerciseLanguage;
  title: string;
  prompt: string;
  starter_code: string;
  tests: ExerciseTest[];
  hints: string[];
  created_at: string;
  retired_at: string | null;
  code: string | null;
  attempts: number;
  passed_at: string | null;
  last_run_at: string | null;
  last_passed: number | null;
  last_total: number | null;
};

export type LessonRow = {
  id: string;
  user_id: string;
  concept_id: string;
  title: string;
  body: string;
  reason: LessonReason;
  created_at: string;
  retired_at: string | null;
  read_at: string | null;
};

export type NoteRow = {
  id: string;
  user_id: string;
  concept_id: string;
  lesson_id: string | null;
  lesson_title: string;
  quote: string;
  comment: string | null;
  block: number;
  start_offset: number;
  end_offset: number;
  created_at: string;
  updated_at: string;
};

export type MasteryRow = {
  user_id: string;
  concept_id: string;
  box: number;
  due_on: string;
  correct_count: number;
  wrong_count: number;
  last_question_id: string | null;
  last_reviewed_at: string | null;
};

export type AnswerRow = {
  id: string;
  user_id: string;
  question_id: string | null;
  concept_id: string;
  correct: boolean;
  chosen_answer: string;
  dont_know: boolean;
  duration_ms: number;
  answered_at: string;
};

export type JournalRow = {
  id: string;
  user_id: string;
  concept_id: string | null;
  kind: JournalKind;
  text: string;
  learner_words: boolean;
  created_at: string;
};

export type StudyDayRow = {
  user_id: string;
  day: string;
  reviews: number;
};

export type AgentTokenRow = {
  id: string;
  user_id: string;
  name: string;
  created_at: string;
  last_used_at: string | null;
  revoked_at: string | null;
};

export const toConcept = (row: ConceptRow): Concept => ({
  id: row.id,
  ownerId: row.owner_id,
  track: row.track,
  chapter: row.chapter,
  title: row.title,
  summary: row.summary,
  depth: row.depth,
  position: row.position,
  prerequisites: row.prerequisites,
});

export const toProfile = (row: ProfileRow): Profile => ({
  userId: row.user_id,
  displayName: row.display_name,
  learningProfile: row.learning_profile,
  interests: row.interests,
  dailyGoal: row.daily_goal,
  reminderTime: row.reminder_time?.slice(0, 5) ?? null,
  timezone: row.timezone,
  studyTracks: row.study_tracks ?? null,
});

/** Only the fields present in the update, so a partial update never clears the others. */
export function fromProfileUpdate(update: ProfileUpdate): Partial<ProfileRow> {
  const row: Partial<ProfileRow> = {};
  if (update.displayName !== undefined) row.display_name = update.displayName;
  if (update.learningProfile !== undefined) row.learning_profile = update.learningProfile;
  if (update.interests !== undefined) row.interests = update.interests;
  if (update.dailyGoal !== undefined) row.daily_goal = update.dailyGoal;
  if (update.reminderTime !== undefined) row.reminder_time = update.reminderTime;
  if (update.timezone !== undefined) row.timezone = update.timezone;
  if (update.studyTracks !== undefined) row.study_tracks = update.studyTracks;
  return row;
}

export const toQuestion = (row: QuestionRow): Question => ({
  id: row.id,
  userId: row.user_id,
  conceptId: row.concept_id,
  prompt: row.prompt,
  code: row.code,
  correctAnswer: row.correct_answer,
  wrongAnswers: row.wrong_answers,
  explanation: row.explanation,
  source: row.source,
  createdAt: row.created_at,
  retiredAt: row.retired_at,
});

export const toExercise = (row: ExerciseRow): Exercise => ({
  id: row.id,
  userId: row.user_id,
  conceptId: row.concept_id,
  language: row.language,
  title: row.title,
  prompt: row.prompt,
  starterCode: row.starter_code,
  tests: row.tests,
  hints: row.hints,
  createdAt: row.created_at,
  retiredAt: row.retired_at,
  code: row.code,
  attempts: row.attempts,
  passedAt: row.passed_at,
  lastRunAt: row.last_run_at,
  lastPassed: row.last_passed,
  lastTotal: row.last_total,
});

export const toLesson = (row: LessonRow): Lesson => ({
  id: row.id,
  userId: row.user_id,
  conceptId: row.concept_id,
  title: row.title,
  body: row.body,
  // Rows from before reasons existed (or a Realtime payload without the column) are path lessons.
  reason: row.reason ?? 'path',
  createdAt: row.created_at,
  retiredAt: row.retired_at,
  readAt: row.read_at,
});

export const toNote = (row: NoteRow): Note => ({
  id: row.id,
  userId: row.user_id,
  conceptId: row.concept_id,
  lessonId: row.lesson_id,
  lessonTitle: row.lesson_title,
  quote: row.quote,
  comment: row.comment,
  block: row.block,
  startOffset: row.start_offset,
  endOffset: row.end_offset,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

export const toMastery = (row: MasteryRow): Mastery => ({
  userId: row.user_id,
  conceptId: row.concept_id,
  box: row.box as Box,
  dueOn: row.due_on,
  correctCount: row.correct_count,
  wrongCount: row.wrong_count,
  lastQuestionId: row.last_question_id,
  lastReviewedAt: row.last_reviewed_at,
});

/** The columns a learner may write; user_id is filled by the database from the JWT. */
export const fromMastery = (mastery: Mastery) => ({
  concept_id: mastery.conceptId,
  box: mastery.box,
  due_on: mastery.dueOn,
  correct_count: mastery.correctCount,
  wrong_count: mastery.wrongCount,
  last_question_id: mastery.lastQuestionId,
  last_reviewed_at: mastery.lastReviewedAt,
});

export const toAnswer = (row: AnswerRow): Answer => ({
  id: row.id,
  userId: row.user_id,
  questionId: row.question_id,
  conceptId: row.concept_id,
  correct: row.correct,
  chosenAnswer: row.chosen_answer,
  ...(row.dont_know ? { dontKnow: true } : {}),
  durationMs: row.duration_ms,
  answeredAt: row.answered_at,
});

export const toJournalEntry = (row: JournalRow): JournalEntry => ({
  id: row.id,
  userId: row.user_id,
  conceptId: row.concept_id,
  kind: row.kind,
  text: row.text,
  learnerWords: row.learner_words,
  createdAt: row.created_at,
});

export const toStudyDay = (row: StudyDayRow): StudyDay => ({ userId: row.user_id, day: row.day, reviews: row.reviews });

export const toAgentToken = (row: AgentTokenRow): AgentToken => ({
  id: row.id,
  userId: row.user_id,
  name: row.name,
  createdAt: row.created_at,
  lastUsedAt: row.last_used_at,
  revokedAt: row.revoked_at,
});
