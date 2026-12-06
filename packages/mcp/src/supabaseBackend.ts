import type { ConceptInput, ExerciseInput, JournalEntryInput, LessonInput, QuestionInput } from '@lume/core';
import {
  AgentError,
  type AgentConcept,
  type AgentContext,
  type AgentExercise,
  type AgentLesson,
  type AgentQuestion,
  type Backend,
  type ProfilePatch,
} from './backend';
import { networkError, sessionExpired, translateDbError } from './errors';

/** The one method of the Supabase client we use (also implemented by the PGlite test adapter). */
export interface RpcClient {
  rpc(fn: string, args: Record<string, unknown>): PromiseLike<{ data: unknown; error: { message: string } | null }>;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Talks to the learner's Lume through the `agent_*` RPCs. Two identities:
 * - a personal agent token (`lume_...`) with a client on the anon key;
 * - `null` ("session" mode): the client already carries the learner's own JWT (the OAuth path of
 *   the remote server), so the RPCs resolve the learner from `auth.uid()`.
 */
export class SupabaseBackend implements Backend {
  readonly mode = 'cloud' as const;

  constructor(
    private readonly client: RpcClient,
    private readonly token: string | null,
  ) {}

  private async call<T>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
    let response: { data: unknown; error: { message: string } | null };
    try {
      response = await this.client.rpc(fn, { token: this.token, ...args });
    } catch {
      throw networkError();
    }
    if (response.error) {
      // supabase-js reports a failed fetch as an error object too.
      if (/fetch failed|Failed to fetch|NetworkError|ECONNREFUSED|ENOTFOUND/i.test(response.error.message)) throw networkError();
      if (this.token === null && /invalid agent token|JWT expired/i.test(response.error.message)) throw sessionExpired();
      throw translateDbError(response.error.message);
    }
    return response.data as T;
  }

  getContext(): Promise<AgentContext> {
    return this.call<AgentContext>('agent_get_context');
  }

  async listConcepts(): Promise<AgentConcept[]> {
    return (await this.getContext()).concepts;
  }

  listQuestions(conceptId: string): Promise<AgentQuestion[]> {
    return this.call<AgentQuestion[]>('agent_list_questions', { concept_id: conceptId });
  }

  createQuestions(questions: QuestionInput[]): Promise<string[]> {
    return this.call<string[]>('agent_create_questions', { questions });
  }

  async retireQuestion(questionId: string): Promise<void> {
    if (!UUID.test(questionId)) {
      throw new AgentError(`Id de pergunta inválido: ${questionId}. Veja os ids com listar_perguntas.`);
    }
    await this.call('agent_retire_question', { question_id: questionId });
  }

  addConcept(concept: ConceptInput): Promise<string> {
    return this.call<string>('agent_add_concept', { concept });
  }

  addJournal(entry: JournalEntryInput): Promise<string> {
    return this.call<string>('agent_add_journal', { entry });
  }

  async updateProfile(patch: ProfilePatch): Promise<void> {
    await this.call('agent_update_profile', {
      learning_profile: patch.learningProfile ?? null,
      interests: patch.interests ?? null,
      study_tracks: patch.studyTracks ?? null,
    });
  }

  listExercises(conceptId?: string): Promise<AgentExercise[]> {
    return this.call<AgentExercise[]>('agent_list_exercises', { concept_id: conceptId ?? null });
  }

  createExercises(exercises: ExerciseInput[]): Promise<string[]> {
    return this.call<string[]>('agent_create_exercises', { exercises });
  }

  async retireExercise(exerciseId: string): Promise<void> {
    if (!UUID.test(exerciseId)) {
      throw new AgentError(`Id de exercício inválido: ${exerciseId}. Veja os ids com listar_exercicios.`);
    }
    await this.call('agent_retire_exercise', { exercise_id: exerciseId });
  }

  listLessons(conceptId?: string): Promise<AgentLesson[]> {
    return this.call<AgentLesson[]>('agent_list_lessons', { concept_id: conceptId ?? null });
  }

  createLesson(lesson: LessonInput): Promise<string> {
    return this.call<string>('agent_create_lesson', { lesson });
  }

  async retireLesson(lessonId: string): Promise<void> {
    if (!UUID.test(lessonId)) {
      throw new AgentError(`Id de lição inválido: ${lessonId}. Veja os ids com listar_licoes.`);
    }
    await this.call('agent_retire_lesson', { lesson_id: lessonId });
  }
}
