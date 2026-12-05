import {
  countDue,
  currentStreak,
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
