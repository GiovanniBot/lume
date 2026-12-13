import { describe, expect, it } from 'vitest';
import { fromMastery, fromProfileUpdate, toAnswer, toConcept, toProfile, type AnswerRow, type ProfileRow } from './rows';

const profileRow: ProfileRow = {
  user_id: 'u',
  display_name: 'Ana',
  learning_profile: '',
  interests: [],
  daily_goal: 10,
  reminder_time: '07:30:00',
  timezone: 'America/Sao_Paulo',
  study_tracks: null,
};

describe('row mapping', () => {
  it('reads Postgres time as HH:MM', () => {
    expect(toProfile(profileRow).reminderTime).toBe('07:30');
  });

  it('sends only the fields present in a profile update', () => {
    expect(fromProfileUpdate({ dailyGoal: 12, reminderTime: null })).toEqual({ daily_goal: 12, reminder_time: null });
  });

  it('maps study tracks both ways', () => {
    expect(toProfile(profileRow).studyTracks).toBeNull();
    expect(toProfile({ ...profileRow, study_tracks: ['css', 'react'] }).studyTracks).toEqual(['css', 'react']);
    expect(fromProfileUpdate({ studyTracks: [] })).toEqual({ study_tracks: [] });
    expect(fromProfileUpdate({ studyTracks: ['react', 'css'] })).toEqual({ study_tracks: ['react', 'css'] });
  });

  it('reads track, chapter and depth of a concept', () => {
    const concept = toConcept({
      id: 'meu.abcdef',
      owner_id: 'u',
      track: 'js',
      chapter: 'personal',
      title: 'Meu',
      summary: 's',
      depth: null,
      position: 300,
      prerequisites: [],
    });
    expect(concept).toMatchObject({ track: 'js', chapter: 'personal', depth: null, position: 300 });
  });

  it('reads "Não sei" on an answer, and leaves the flag out otherwise', () => {
    const row: AnswerRow = {
      id: 'a',
      user_id: 'u',
      question_id: 'q',
      concept_id: 'js-scope',
      correct: false,
      chosen_answer: '',
      dont_know: true,
      duration_ms: 900,
      answered_at: '2026-05-10T15:00:00Z',
    };
    expect(toAnswer(row)).toMatchObject({ correct: false, chosenAnswer: '', dontKnow: true });
    expect(toAnswer({ ...row, chosen_answer: 'e1', dont_know: false })).not.toHaveProperty('dontKnow');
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
