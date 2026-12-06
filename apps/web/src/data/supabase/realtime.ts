import type { SupabaseClient } from '@supabase/supabase-js';
import type { NewItem } from '../DataStore';
import type { Database } from './database';
import { toExercise, toLesson, toQuestion, type ExerciseRow, type LessonRow, type QuestionRow } from './rows';

/** The part of the Supabase client the live subscription uses (a fake one in the tests). */
export type RealtimeClient = Pick<SupabaseClient<Database>, 'channel' | 'removeChannel'>;

let channels = 0;

/**
 * Listens to INSERTs on the learner's questions, exercises and lessons (Supabase Realtime, `postgres_changes`) and
 * hands each new row to `listener` in the app's shape. Realtime checks RLS before delivering a row, and the
 * filter keeps the traffic to this learner's rows. Returns a function that leaves the channel.
 * Needs the tables in the `supabase_realtime` publication (migrations 20261206000002_realtime.sql and
 * 20261207000003_lessons.sql).
 */
export function subscribeNewItems(client: RealtimeClient, userId: string, listener: (item: NewItem) => void): () => void {
  const filter = `user_id=eq.${userId}`;
  channels += 1;
  const channel = client
    .channel(`novidades-${userId}-${channels}`)
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'questions', filter }, (payload) => {
      listener({ kind: 'question', question: toQuestion(payload.new as QuestionRow) });
    })
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'exercises', filter }, (payload) => {
      listener({ kind: 'exercise', exercise: toExercise(payload.new as ExerciseRow) });
    })
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'lessons', filter }, (payload) => {
      listener({ kind: 'lesson', lesson: toLesson(payload.new as LessonRow) });
    })
    .subscribe();
  return () => {
    void client.removeChannel(channel);
  };
}
