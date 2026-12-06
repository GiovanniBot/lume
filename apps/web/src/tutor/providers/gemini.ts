import { readErrorBody, readSseData, isAbort } from './sse';
import { errorKindFromStatus, TUTOR_MAX_TOKENS, TutorError, tutorError, type ChatEnd, type ModelOption, type TutorProvider } from './types';

const BASE = 'https://generativelanguage.googleapis.com/v1beta';

/** Text chat models only. */
const NOT_CHAT = /embedding|image|tts|audio|live|aqa|robotics|computer-use|learnlm|gemma/;

const versionOf = (id: string) => (id.match(/gemini-(\d+(?:\.\d+)?)/)?.[1] ?? '0').split('.').map(Number);
const compareVersions = (a: number[], b: number[]) => (b[0]! - a[0]!) || ((b[1] ?? 0) - (a[1] ?? 0));

/** Cheapest current general model by name: the newest stable `flash-lite`, else `flash`, else any stable one. */
export function geminiDefaultModel(models: readonly ModelOption[]): string | null {
  const stable = models.map((model) => model.id).filter((id) => !/preview|exp|latest|-\d{3}$/.test(id));
  for (const tier of [/-flash-lite$/, /-flash$/, /./]) {
    const candidates = stable.filter((id) => tier.test(id)).sort((a, b) => compareVersions(versionOf(a), versionOf(b)));
    if (candidates[0]) return candidates[0];
  }
  return models[0]?.id ?? null;
}

async function failure(response: Response): Promise<TutorError> {
  const { code, message } = await readErrorBody(response);
  // A wrong key comes back as 400 INVALID_ARGUMENT with "API key not valid".
  if (response.status === 400 && /api key/i.test(message ?? '')) return tutorError('auth');
  return tutorError(errorKindFromStatus(response.status, code === 'RESOURCE_EXHAUSTED' ? undefined : code));
}

export const geminiProvider: TutorProvider = {
  id: 'gemini',
  label: 'Gemini (Google)',
  keyUrl: 'https://aistudio.google.com/apikey',
  keyPlaceholder: 'AIza…',

  async listModels(apiKey, signal) {
    let response: Response;
    try {
      response = await fetch(`${BASE}/models?pageSize=1000`, { headers: { 'x-goog-api-key': apiKey }, signal });
    } catch (error) {
      if (isAbort(error)) throw error;
      throw tutorError('network');
    }
    if (!response.ok) throw await failure(response);
    const body = (await response.json()) as { models?: { name?: unknown; displayName?: unknown; supportedGenerationMethods?: unknown }[] };
    return (body.models ?? [])
      .filter((model) => Array.isArray(model.supportedGenerationMethods) && model.supportedGenerationMethods.includes('generateContent'))
      .map((model) => ({
        id: typeof model.name === 'string' ? model.name.replace(/^models\//, '') : '',
        label: typeof model.displayName === 'string' ? model.displayName : '',
      }))
      .filter((model) => model.id.startsWith('gemini-') && !NOT_CHAT.test(model.id))
      .map((model) => ({ id: model.id, label: model.label ? `${model.label} (${model.id})` : model.id }))
      .sort((a, b) => a.id.localeCompare(b.id));
  },

  defaultModel: geminiDefaultModel,

  async streamChat({ apiKey, model, system, turns, maxTokens = TUTOR_MAX_TOKENS, signal, onText }) {
    let response: Response;
    try {
      response = await fetch(`${BASE}/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`, {
        method: 'POST',
        headers: { 'x-goog-api-key': apiKey, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents: turns.map((turn) => ({ role: turn.role === 'assistant' ? 'model' : 'user', parts: [{ text: turn.text }] })),
          generationConfig: { maxOutputTokens: maxTokens },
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
        const chunk = JSON.parse(data) as {
          candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] }; finishReason?: string }[];
          promptFeedback?: { blockReason?: string };
          error?: { code?: number; status?: string };
        };
        if (chunk.error) throw tutorError(errorKindFromStatus(chunk.error.code ?? 500));
        if (chunk.promptFeedback?.blockReason) end = 'refusal';
        const candidate = chunk.candidates?.[0];
        for (const part of candidate?.content?.parts ?? []) if (part.text && !part.thought) onText(part.text);
        if (candidate?.finishReason === 'MAX_TOKENS') end = 'max_tokens';
        if (candidate?.finishReason && /SAFETY|BLOCKLIST|PROHIBITED|RECITATION|SPII/.test(candidate.finishReason)) end = 'refusal';
      }
    } catch (error) {
      if (isAbort(error) || signal?.aborted) return 'stopped';
      if (error instanceof TutorError) throw error;
      throw tutorError('network');
    }
    return signal?.aborted ? 'stopped' : end;
  },
};
