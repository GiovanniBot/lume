import type { Answer, Concept, Exercise, JournalEntry, Lesson, Mastery, Note, Profile, Question, StudyDay } from '@lume/core';
import { openDB, type DBSchema, type IDBPDatabase } from 'idb';

/** IndexedDB layout of local mode. Bump DB_VERSION and add a step to `upgrade` to change it. */
export interface LumeDB extends DBSchema {
  /** Small key/value records. Today only the local session ("Experimentar sem conta"). */
  meta: { key: 'session'; value: { startedAt: string } };
  profile: { key: string; value: Profile };
  /** Personal concepts only; the global catalog ships with the app. */
  concepts: { key: string; value: Concept };
  questions: { key: string; value: Question; indexes: { byConcept: string } };
  mastery: { key: string; value: Mastery };
  answers: { key: string; value: Answer; indexes: { byTime: string } };
  journal: { key: string; value: JournalEntry; indexes: { byTime: string } };
  studyDays: { key: string; value: StudyDay };
  /** Coding exercises (from imported packs) with the learner's progress. Since version 2. */
  exercises: { key: string; value: Exercise; indexes: { byConcept: string } };
  /** Lessons (from imported packs), retired ones included, with when the learner read them. Since version 3. */
  lessons: { key: string; value: Lesson; indexes: { byConcept: string } };
  /** Passages the learner kept from the bases, with their comments. Since version 4. */
  notes: { key: string; value: Note; indexes: { byTime: string } };
}

export const DB_VERSION = 4;

export function openLumeDB(name = 'lume'): Promise<IDBPDatabase<LumeDB>> {
  return openDB<LumeDB>(name, DB_VERSION, {
    // Each step runs once, in order, so a browser on any older version catches up without losing data.
    upgrade(db, oldVersion) {
      if (oldVersion < 1) {
        db.createObjectStore('meta');
        db.createObjectStore('profile', { keyPath: 'userId' });
        db.createObjectStore('concepts', { keyPath: 'id' });
        db.createObjectStore('questions', { keyPath: 'id' }).createIndex('byConcept', 'conceptId');
        db.createObjectStore('mastery', { keyPath: 'conceptId' });
        db.createObjectStore('answers', { keyPath: 'id' }).createIndex('byTime', 'answeredAt');
        db.createObjectStore('journal', { keyPath: 'id' }).createIndex('byTime', 'createdAt');
        db.createObjectStore('studyDays', { keyPath: 'day' });
      }
      if (oldVersion < 2) {
        db.createObjectStore('exercises', { keyPath: 'id' }).createIndex('byConcept', 'conceptId');
      }
      if (oldVersion < 3) {
        db.createObjectStore('lessons', { keyPath: 'id' }).createIndex('byConcept', 'conceptId');
      }
      if (oldVersion < 4) {
        db.createObjectStore('notes', { keyPath: 'id' }).createIndex('byTime', 'createdAt');
      }
    },
  });
}
