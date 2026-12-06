import type {
  AgentTokenRow,
  AnswerRow,
  ConceptRow,
  ExerciseRow,
  JournalRow,
  LessonRow,
  MasteryRow,
  NoteRow,
  ProfileRow,
  QuestionRow,
  StudyDayRow,
} from './rows';

/** Insert/Update types are loose here; the database's grants, CHECKs and triggers are the real guard. */
type Table<Row> = {
  Row: Row;
  Insert: Partial<Row>;
  Update: Partial<Row>;
  Relationships: [];
};

/** The shape `supabase gen types` would produce, limited to what the web app uses. */
export type Database = {
  public: {
    Tables: {
      concepts: Table<ConceptRow>;
      profiles: Table<ProfileRow>;
      questions: Table<QuestionRow>;
      mastery: Table<MasteryRow>;
      answers: Table<AnswerRow>;
      journal: Table<JournalRow>;
      study_days: Table<StudyDayRow>;
      agent_tokens: Table<AgentTokenRow>;
      exercises: Table<ExerciseRow>;
      lessons: Table<LessonRow>;
      notes: Table<NoteRow>;
    };
    Views: { [_ in never]: never };
    Functions: {
      create_agent_token: { Args: { name: string }; Returns: string };
      delete_my_data: { Args: Record<string, never>; Returns: undefined };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};
