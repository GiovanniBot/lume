import { readErrorBody, readSseData, isAbort } from './sse';
import { errorKindFromStatus, TUTOR_MAX_TOKENS, TutorError, tutorError, type ChatEnd, type ModelOption, type TutorProvider } from './types';

const BASE = 'https://api.openai.com/v1';

/** Chat models only: no audio, images, embeddings, realtime, search or dated snapshots. */
const NOT_CHAT = /audio|realtime|tts|transcribe|image|dall-e|whisper|embedding|moderation|search|instruct|codex|computer|-\d{4}-\d{2}-\d{2}$/;
const isChatModel = (id: string) => /^(gpt-\d|o\d)/.test(id) && !NOT_CHAT.test(id);

/** Version numbers in a model id, for "newest first": gpt-5.1-mini → [5, 1]. */
const versionOf = (id: string) => (id.match(/\d+(?:\.\d+)?/)?.[0] ?? '0').split('.').map(Number);
const compareVersions = (a: number[], b: number[]) => (b[0]! - a[0]!) || ((b[1] ?? 0) - (a[1] ?? 0));

/** Cheapest current general model by name: the newest `gpt-*-nano`, else `-mini`, else the newest `gpt-*`. */
export function openAiDefaultModel(models: readonly ModelOption[]): string | null {
  const gpt = models.map((model) => model.id).filter((id) => /^gpt-\d/.test(id) && !/-(pro|chat-latest)$|-chat/.test(id));
  for (const tier of [/-nano$/, /-mini$/, /^gpt-[\d.]+$/]) {
    const candidates = gpt.filter((id) => tier.test(id)).sort((a, b) => compareVersions(versionOf(a), versionOf(b)));
    if (candidates[0]) return candidates[0];
  }
  return models[0]?.id ?? null;
}

async function failure(response: Response): Promise<TutorError> {
  const { code } = await readErrorBody(response);
  return tutorError(errorKindFromStatus(response.status, code));
}

export const openAiProvider: TutorProvider = {
  id: 'openai',
  label: 'ChatGPT (OpenAI)',
  keyUrl: 'https://platform.openai.com/api-keys',
  keyPlaceholder: 'sk-…',

  async listModels(apiKey, signal) {
    let response: Response;
    try {
      response = await fetch(`${BASE}/models`, { headers: { Authorization: `Bearer ${apiKey}` }, signal });
    } catch (error) {
      if (isAbort(error)) throw error;
      throw tutorError('network');
    }
    if (!response.ok) throw await failure(response);
    const body = (await response.json()) as { data?: { id?: unknown }[] };
    return (body.data ?? [])
      .map((model) => (typeof model.id === 'string' ? model.id : ''))
      .filter(isChatModel)
      .sort()
      .map((id) => ({ id, label: id }));
  },

  defaultModel: openAiDefaultModel,

  async streamChat({ apiKey, model, system, turns, maxTokens = TUTOR_MAX_TOKENS, signal, onText }) {
    let response: Response;
    try {
      response = await fetch(`${BASE}/chat/completions`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model,
          stream: true,
          max_completion_tokens: maxTokens,
          // The system message first and unchanged: OpenAI caches long identical prefixes on its own.
          messages: [{ role: 'system', content: system }, ...turns.map((turn) => ({ role: turn.role, content: turn.text }))],
        }),
        signal,
      });
    } catch (error) {
      if (isAbort(error)) return 'stopped';
      throw tutorError('network');
    }
    if (!response.ok || !response.body) throw await failure(response);

    let end: ChatEnd = 'done';
    try {
      for await (const data of readSseData(response.body, signal)) {
        if (data === '[DONE]') break;
        const chunk = JSON.parse(data) as {
          choices?: { delta?: { content?: string | null; refusal?: string | null }; finish_reason?: string | null }[];
          error?: { code?: string };
        };
        if (chunk.error) throw tutorError(errorKindFromStatus(500, chunk.error.code));
        const choice = chunk.choices?.[0];
        if (choice?.delta?.content) onText(choice.delta.content);
        if (choice?.delta?.refusal) end = 'refusal';
        if (choice?.finish_reason === 'length') end = 'max_tokens';
        if (choice?.finish_reason === 'content_filter') end = 'refusal';
      }
    } catch (error) {
      if (isAbort(error) || signal?.aborted) return 'stopped';
      if (error instanceof TutorError) throw error;
      throw tutorError('network');
    }
    return signal?.aborted ? 'stopped' : end;
  },
};
