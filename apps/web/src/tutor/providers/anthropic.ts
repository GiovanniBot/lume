import Anthropic from '@anthropic-ai/sdk';
import { TUTOR_MAX_TOKENS, TutorError, tutorError, type ChatEnd, type ModelOption, type TutorProvider } from './types';

/** The coordinator's choice for the tutor: fast and cheap, good enough for short guiding answers. */
export const ANTHROPIC_DEFAULT_MODEL = 'claude-haiku-5-5';

/** Tests swap the network for a fake one. */
let fetchImpl: typeof fetch | undefined;
export function setAnthropicFetch(next: typeof fetch | undefined): void {
  fetchImpl = next;
}

function client(apiKey: string): Anthropic {
  return new Anthropic({
    apiKey,
    // The learner's own key, typed into this browser for their own use: calls go straight to Anthropic.
    dangerouslyAllowBrowser: true,
    ...(fetchImpl ? { fetch: fetchImpl } : {}),
  });
}

/** The SDK's typed errors, as what to tell the learner. */
function toTutorError(error: unknown): TutorError {
  if (error instanceof TutorError) return error;
  if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError) return tutorError('auth');
  if (error instanceof Anthropic.PaymentRequiredError) return tutorError('credit');
  if (error instanceof Anthropic.RateLimitError) return tutorError('rate');
  if (error instanceof Anthropic.NotFoundError) return tutorError('model');
  if (error instanceof Anthropic.BadRequestError) {
    // A low balance comes back as a 400 invalid_request_error; its message is the only thing that tells.
    return tutorError(/credit balance|billing/i.test(error.message) ? 'credit' : 'other');
  }
  if (error instanceof Anthropic.APIConnectionError) return tutorError('network');
  if (error instanceof Anthropic.APIError && (error.status === 529 || error.status === 503)) return tutorError('overloaded');
  return tutorError('other');
}

export function anthropicDefaultModel(models: readonly ModelOption[]): string | null {
  if (models.some((model) => model.id === ANTHROPIC_DEFAULT_MODEL)) return ANTHROPIC_DEFAULT_MODEL;
  return models.find((model) => model.id.includes('haiku'))?.id ?? models[0]?.id ?? null;
}

export const anthropicProvider: TutorProvider = {
  id: 'anthropic',
  label: 'Claude (Anthropic)',
  keyUrl: 'https://platform.claude.com/settings/keys',
  keyPlaceholder: 'sk-ant-…',

  async listModels(apiKey, signal) {
    try {
      const models: ModelOption[] = [];
      for await (const model of client(apiKey).models.list({ limit: 100 }, { signal })) {
        models.push({ id: model.id, label: model.display_name ? `${model.display_name} (${model.id})` : model.id });
      }
      return models;
    } catch (error) {
      if (error instanceof Anthropic.APIUserAbortError) throw new DOMException('Aborted', 'AbortError');
      throw toTutorError(error);
    }
  },

  defaultModel: anthropicDefaultModel,

  async streamChat({ apiKey, model, system, turns, maxTokens = TUTOR_MAX_TOKENS, signal, onText }) {
    const stream = client(apiKey).messages.stream(
      {
        model,
        max_tokens: maxTokens,
        // The stable system prompt carries the cache breakpoint; the exercise state lives in the last user turn.
        system: [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }],
        messages: turns.map((turn): Anthropic.MessageParam => ({ role: turn.role, content: turn.text })),
      },
      { signal },
    );
    try {
      for await (const event of stream) {
        if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') onText(event.delta.text);
      }
      const message = await stream.finalMessage();
      const end: ChatEnd = message.stop_reason === 'max_tokens' ? 'max_tokens' : message.stop_reason === 'refusal' ? 'refusal' : 'done';
      return end;
    } catch (error) {
      if (error instanceof Anthropic.APIUserAbortError || signal?.aborted) return 'stopped';
      throw toTutorError(error);
    }
  },
};
