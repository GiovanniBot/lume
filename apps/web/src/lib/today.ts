import {
  countDue,
  currentStreak,
  daysBetween,
  localDay,
  nextReviewDay,
  reviewedToday,
  weekStrip,
  type Concept,
  type Day,
  type Mastery,
  type Profile,
  type Question,
  type StudyDay,
  type WeekDay,
} from '@lume/core';
import { masteryColorOf } from './mastery';
import { nextConcept } from './tracks';

export interface StudyData {
  profile: Profile;
  concepts: Concept[];
  questions: Question[];
  mastery: Mastery[];
  studyDays: StudyDay[];
}

export interface TodayPlan {
  today: Day;
  streak: number;
  week: WeekDay[];
  hasQuestions: boolean;
  /** Concepts due today or earlier, ignoring the daily goal. */
  due: number;
  /** Concepts already reviewed today. */
  done: number;
  /** What a normal session would take now: due concepts, up to what's left of the goal. */
  sessionSize: number;
  nextReview: Day | null;
}

/**
 * What to ask the agent about next, for Hoje's nudges: the next concept (as on the track maps) of the first
 * chosen track that still has one; `undefined` with no chosen tracks or when they are all done.
 */
export function nextStudyConcept({ profile, concepts, questions, mastery }: StudyData): Concept | undefined {
  const colorOf = masteryColorOf(questions, mastery);
  for (const track of profile.studyTracks ?? []) {
    const inTrack = concepts.filter((concept) => concept.track === track);
    const next = nextConcept(inTrack, new Map(inTrack.map((concept) => [concept.id, colorOf(concept.id)])));
    if (next) return next;
  }
  return undefined;
}

/** Everything the Hoje tab and the review need to know about "today". */
export function planToday({ profile, concepts, questions, mastery, studyDays }: StudyData, now: Date): TodayPlan {
  const today = localDay(now, profile.timezone);
  const due = countDue({ concepts, questions, mastery, today });
  const done = reviewedToday(mastery, today, profile.timezone);
  return {
    today,
    streak: currentStreak(studyDays, now, profile.timezone),
    week: weekStrip(studyDays, today),
    hasQuestions: questions.length > 0,
    due,
    done,
    sessionSize: Math.min(due, Math.max(0, profile.dailyGoal - done)),
    nextReview: nextReviewDay(questions, mastery, today),
  };
}

/**
 * Days since the learner last reviewed: 0 when they reviewed today, 1 for yesterday; `null` when they never
 * reviewed. Hoje welcomes someone back ("retorno") after 3 days or more.
 */
export function daysAway(studyDays: readonly StudyDay[], today: Day): number | null {
  let last: Day | null = null;
  for (const { day, reviews } of studyDays) if (reviews > 0 && day <= today && (last === null || day > last)) last = day;
  return last === null ? null : daysBetween(last, today);
}

/** Days away after which Hoje's mascot says "Que bom ter você de volta!" (once that day). */
export const WELCOME_BACK_AFTER_DAYS = 3;
