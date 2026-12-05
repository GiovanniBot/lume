import { describe, expect, it } from 'vitest';
import { fromMastery, fromProfileUpdate, toProfile } from './rows';

describe('row mapping', () => {
  it('reads Postgres time as HH:MM', () => {
    const profile = toProfile({
      user_id: 'u',
      display_name: 'Ana',
      learning_profile: '',
      interests: [],
      daily_goal: 10,
      reminder_time: '07:30:00',
      timezone: 'America/Sao_Paulo',
    });
    expect(profile.reminderTime).toBe('07:30');
  });

  it('sends only the fields present in a profile update', () => {
    expect(fromProfileUpdate({ dailyGoal: 12, reminderTime: null })).toEqual({ daily_goal: 12, reminder_time: null });
  });

  it('never sends user_id for mastery (the database takes it from the JWT)', () => {
    const row = fromMastery({
      userId: 'u',
      conceptId: 'js-scope',
      box: 2,
      dueOn: '2026-05-13',
      correctCount: 2,
      wrongCount: 0,
      lastQuestionId: 'q',
      lastReviewedAt: '2026-05-10T15:00:00Z',
    });
    expect(row).not.toHaveProperty('user_id');
    expect(row).toMatchObject({ concept_id: 'js-scope', box: 2, due_on: '2026-05-13' });
  });
});
