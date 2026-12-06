import { afterEach, describe, expect, it, vi } from 'vitest';
import { anthropicDefaultModel, anthropicProvider, setAnthropicFetch } from './anthropic';
import { geminiDefaultModel, geminiProvider } from './gemini';
import { openAiDefaultModel, openAiProvider } from './openai';
import { readSseData } from './sse';
import { TutorError, type ChatRequest } from './types';

const encoder = new TextEncoder();

/** A streamed response body, split into chunks at awkward places like a real network would. */
function sseResponse(text: string, init: ResponseInit = {}, chunkSize = 7): Response {
  const bytes = encoder.encode(text);
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      for (let index = 0; index < bytes.length; index += chunkSize) controller.enqueue(bytes.slice(index, index + chunkSize));
      controller.close();
    },
  });
  return new Response(body, { status: 200, headers: { 'content-type': 'text/event-stream' }, ...init });
}

const json = (value: unknown, status = 200) => new Response(JSON.stringify(value), { status, headers: { 'content-type': 'application/json' } });

function request(overrides: Partial<ChatRequest> = {}): ChatRequest & { received: string[] } {
  const received: string[] = [];
  return {
    apiKey: 'test-key',
    model: 'model-x',
    system: 'SYSTEM',
    turns: [
      { role: 'user', text: 'oi' },
      { role: 'assistant', text: 'olá' },
      { role: 'user', text: 'ajuda' },
    ],
    onText: (delta) => received.push(delta),
    received,
    ...overrides,
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
  setAnthropicFetch(undefined);
});

describe('readSseData', () => {
  it('joins events split across chunks and ignores comments', async () => {
    const response = sseResponse(': ping\n\ndata: {"a":1}\r\n\r\ndata: one\ndata: two\n\ndata: [DONE]\n\n', {}, 3);
    const events: string[] = [];
    for await (const data of readSseData(response.body!)) events.push(data);
    expect(events).toEqual(['{"a":1}', 'one\ntwo', '[DONE]']);
  });
});

describe('OpenAI', () => {
  it('streams the reply and sends the system message first', async () => {
    const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) =>
      sseResponse(
        [
          'data: {"choices":[{"delta":{"role":"assistant","content":""}}]}',
          'data: {"choices":[{"delta":{"content":"Qual teste "}}]}',
          'data: {"choices":[{"delta":{"content":"falha?"},"finish_reason":"stop"}]}',
          'data: [DONE]',
          '',
        ].join('\n\n'),
      ),
    );
    vi.stubGlobal('fetch', fetchMock);
    const chat = request();
    expect(await openAiProvider.streamChat(chat)).toBe('done');
    expect(chat.received.join('')).toBe('Qual teste falha?');
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe('https://api.openai.com/v1/chat/completions');
    expect((init!.headers as Record<string, string>).Authorization).toBe('Bearer test-key');
    const body = JSON.parse(init!.body as string);
    expect(body).toMatchObject({ model: 'model-x', stream: true, max_completion_tokens: 4096 });
    expect(body.messages).toEqual([
      { role: 'system', content: 'SYSTEM' },
      { role: 'user', content: 'oi' },
      { role: 'assistant', content: 'olá' },
      { role: 'user', content: 'ajuda' },
    ]);
  });

  it('reports the length cap and translates errors', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => sseResponse('data: {"choices":[{"delta":{"content":"a"},"finish_reason":"length"}]}\n\ndata: [DONE]\n\n')));
    expect(await openAiProvider.streamChat(request())).toBe('max_tokens');

    vi.stubGlobal('fetch', vi.fn(async () => json({ error: { message: 'Incorrect API key', code: 'invalid_api_key' } }, 401)));
    await expect(openAiProvider.streamChat(request())).rejects.toMatchObject({ kind: 'auth' });
    vi.stubGlobal('fetch', vi.fn(async () => json({ error: { message: 'quota', code: 'insufficient_quota' } }, 429)));
    await expect(openAiProvider.streamChat(request())).rejects.toMatchObject({ kind: 'credit' });
    vi.stubGlobal('fetch', vi.fn(async () => json({ error: { message: 'slow down', code: 'rate_limit_exceeded' } }, 429)));
    await expect(openAiProvider.streamChat(request())).rejects.toMatchObject({ kind: 'rate' });
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('Failed to fetch'))));
    await expect(openAiProvider.streamChat(request())).rejects.toMatchObject({ kind: 'network' });
  });

  it('stops when aborted', async () => {
    const controller = new AbortController();
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => sseResponse('data: {"choices":[{"delta":{"content":"um "}}]}\n\ndata: {"choices":[{"delta":{"content":"dois"}}]}\n\n', {}, 200)),
    );
    const chat = request({ signal: controller.signal, onText: () => controller.abort() });
    expect(await openAiProvider.streamChat(chat)).toBe('stopped');
  });

  it('lists chat models and picks the cheapest current one by name', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        json({
          data: ['gpt-4.1-nano', 'gpt-5-nano', 'gpt-5-mini', 'gpt-5', 'gpt-5-nano-2025-08-07', 'whisper-1', 'text-embedding-3-small', 'gpt-4o-audio-preview', 'o3'].map(
            (id) => ({ id }),
          ),
        }),
      ),
    );
    const models = await openAiProvider.listModels('k');
    expect(models.map((model) => model.id)).toEqual(['gpt-4.1-nano', 'gpt-5', 'gpt-5-mini', 'gpt-5-nano', 'o3']);
    expect(openAiDefaultModel(models)).toBe('gpt-5-nano');
    expect(openAiDefaultModel([{ id: 'gpt-4.1-mini', label: '' }, { id: 'gpt-4o', label: '' }])).toBe('gpt-4.1-mini');
  });
});

describe('Gemini', () => {
  it('streams text parts, skips thoughts and maps roles', async () => {
    const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) =>
      sseResponse(
        [
          'data: {"candidates":[{"content":{"parts":[{"text":"pensando","thought":true}],"role":"model"}}]}',
          'data: {"candidates":[{"content":{"parts":[{"text":"O que o "}],"role":"model"}}]}',
          'data: {"candidates":[{"content":{"parts":[{"text":"teste espera?"}],"role":"model"},"finishReason":"STOP"}]}',
          '',
        ].join('\r\n\r\n'),
      ),
    );
    vi.stubGlobal('fetch', fetchMock);
    const chat = request({ model: 'gemini-2.5-flash-lite' });
    expect(await geminiProvider.streamChat(chat)).toBe('done');
    expect(chat.received.join('')).toBe('O que o teste espera?');
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-lite:streamGenerateContent?alt=sse');
    expect((init!.headers as Record<string, string>)['x-goog-api-key']).toBe('test-key');
    const body = JSON.parse(init!.body as string);
    expect(body.systemInstruction).toEqual({ parts: [{ text: 'SYSTEM' }] });
    expect(body.contents.map((content: { role: string }) => content.role)).toEqual(['user', 'model', 'user']);
    expect(body.generationConfig).toEqual({ maxOutputTokens: 4096 });
  });

  it('reports safety stops and translates errors', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => sseResponse('data: {"candidates":[{"finishReason":"SAFETY"}]}\n\n')));
    expect(await geminiProvider.streamChat(request())).toBe('refusal');
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => json({ error: { code: 400, message: 'API key not valid. Please pass a valid API key.', status: 'INVALID_ARGUMENT' } }, 400)),
    );
    await expect(geminiProvider.streamChat(request())).rejects.toMatchObject({ kind: 'auth' });
    vi.stubGlobal('fetch', vi.fn(async () => json({ error: { code: 429, message: 'Resource exhausted', status: 'RESOURCE_EXHAUSTED' } }, 429)));
    await expect(geminiProvider.streamChat(request())).rejects.toMatchObject({ kind: 'rate' });
  });

  it('lists text models and picks the newest stable flash-lite', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        json({
          models: [
            { name: 'models/gemini-2.0-flash-lite', displayName: 'Gemini 2.0 Flash-Lite', supportedGenerationMethods: ['generateContent'] },
            { name: 'models/gemini-2.5-flash-lite', displayName: 'Gemini 2.5 Flash-Lite', supportedGenerationMethods: ['generateContent'] },
            { name: 'models/gemini-3-flash-lite-preview', displayName: 'Preview', supportedGenerationMethods: ['generateContent'] },
            { name: 'models/gemini-2.5-pro', displayName: 'Gemini 2.5 Pro', supportedGenerationMethods: ['generateContent'] },
            { name: 'models/text-embedding-004', supportedGenerationMethods: ['embedContent'] },
            { name: 'models/gemini-2.5-flash-image', supportedGenerationMethods: ['generateContent'] },
          ],
        }),
      ),
    );
    const models = await geminiProvider.listModels('k');
    expect(models.map((model) => model.id)).toEqual(['gemini-2.0-flash-lite', 'gemini-2.5-flash-lite', 'gemini-2.5-pro', 'gemini-3-flash-lite-preview']);
    expect(models[1]!.label).toBe('Gemini 2.5 Flash-Lite (gemini-2.5-flash-lite)');
    expect(geminiDefaultModel(models)).toBe('gemini-2.5-flash-lite');
  });
});

describe('Anthropic (official SDK, browser access)', () => {
  const sse = (events: [string, unknown][]) => events.map(([event, data]) => `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`).join('');
  const message = { id: 'msg_1', type: 'message', role: 'assistant', model: 'claude-haiku-5-5', content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 10, output_tokens: 0 } };

  it('streams text deltas, caches the system prompt and sends the browser header', async () => {
    const fetchMock = vi.fn(async (_url: RequestInfo | URL, _init?: RequestInit) =>
      sseResponse(
        sse([
          ['message_start', { type: 'message_start', message }],
          ['content_block_start', { type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } }],
          ['content_block_delta', { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: 'O que você ' } }],
          ['content_block_delta', { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: 'espera?' } }],
          ['content_block_stop', { type: 'content_block_stop', index: 0 }],
          ['message_delta', { type: 'message_delta', delta: { stop_reason: 'end_turn', stop_sequence: null }, usage: { output_tokens: 5 } }],
          ['message_stop', { type: 'message_stop' }],
        ]),
      ),
    );
    setAnthropicFetch(fetchMock as unknown as typeof fetch);
    const chat = request({ model: 'claude-haiku-5-5' });
    expect(await anthropicProvider.streamChat(chat)).toBe('done');
    expect(chat.received.join('')).toBe('O que você espera?');

    const [url, init] = fetchMock.mock.calls[0]!;
    expect(String(url)).toBe('https://api.anthropic.com/v1/messages');
    const headers = new Headers(init!.headers);
    // SDK 1.x sends the key as a bearer token.
    expect(headers.get('authorization')).toBe('Bearer test-key');
    expect(headers.get('anthropic-dangerous-direct-browser-access')).toBe('true');
    const body = JSON.parse(init!.body as string);
    expect(body).toMatchObject({ model: 'claude-haiku-5-5', max_tokens: 4096, stream: true });
    expect(body.system).toEqual([{ type: 'text', text: 'SYSTEM', cache_control: { type: 'ephemeral' } }]);
    expect(body.messages).toEqual([
      { role: 'user', content: 'oi' },
      { role: 'assistant', content: 'olá' },
      { role: 'user', content: 'ajuda' },
    ]);
  });

  it('reports refusals and translates the SDK errors', async () => {
    setAnthropicFetch(
      vi.fn(async () =>
        sseResponse(
          sse([
            ['message_start', { type: 'message_start', message }],
            ['message_delta', { type: 'message_delta', delta: { stop_reason: 'refusal', stop_sequence: null }, usage: { output_tokens: 0 } }],
            ['message_stop', { type: 'message_stop' }],
          ]),
        ),
      ) as unknown as typeof fetch,
    );
    expect(await anthropicProvider.streamChat(request())).toBe('refusal');

    const error = (status: number, type: string, text: string) =>
      vi.fn(async () => json({ type: 'error', error: { type, message: text } }, status)) as unknown as typeof fetch;
    setAnthropicFetch(error(401, 'authentication_error', 'invalid x-api-key'));
    await expect(anthropicProvider.streamChat(request())).rejects.toMatchObject({ kind: 'auth' });
    setAnthropicFetch(error(400, 'invalid_request_error', 'Your credit balance is too low to access the Anthropic API.'));
    await expect(anthropicProvider.streamChat(request())).rejects.toMatchObject({ kind: 'credit' });
    setAnthropicFetch(error(404, 'not_found_error', 'model: nope'));
    await expect(anthropicProvider.streamChat(request())).rejects.toMatchObject({ kind: 'model' });
    const rejected = await anthropicProvider.streamChat(request()).catch((caught: unknown) => caught);
    expect(rejected).toBeInstanceOf(TutorError);
    expect((rejected as TutorError).message).toMatch(/Escolha outro/);
  });

  it('lists models through the Models API and prefers Haiku 5.5', async () => {
    setAnthropicFetch(
      vi.fn(async () =>
        json({
          data: [
            { type: 'model', id: 'claude-opus-5-5', display_name: 'Claude Opus 5.5', created_at: '2026-10-01T00:00:00Z' },
            { type: 'model', id: 'claude-haiku-5-5', display_name: 'Claude Haiku 5.5', created_at: '2026-10-01T00:00:00Z' },
          ],
          has_more: false,
          first_id: 'claude-opus-5-5',
          last_id: 'claude-haiku-5-5',
        }),
      ) as unknown as typeof fetch,
    );
    const models = await anthropicProvider.listModels('k');
    expect(models).toEqual([
      { id: 'claude-opus-5-5', label: 'Claude Opus 5.5 (claude-opus-5-5)' },
      { id: 'claude-haiku-5-5', label: 'Claude Haiku 5.5 (claude-haiku-5-5)' },
    ]);
    expect(anthropicDefaultModel(models)).toBe('claude-haiku-5-5');
    expect(anthropicDefaultModel([{ id: 'claude-sonnet-5-5', label: '' }, { id: 'claude-haiku-4-5', label: '' }])).toBe('claude-haiku-4-5');
  });
});
