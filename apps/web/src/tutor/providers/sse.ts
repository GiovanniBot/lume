/**
 * Reads a Server-Sent Events body and yields each event's `data` (multi-line data joined with newlines).
 * Enough for OpenAI's and Gemini's streams; the Anthropic SDK parses its own.
 */
export async function* readSseData(body: ReadableStream<Uint8Array>, signal?: AbortSignal): AsyncGenerator<string> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let data: string[] = [];
  const onAbort = () => void reader.cancel().catch(() => undefined);
  signal?.addEventListener('abort', onAbort);
  try {
    for (;;) {
      if (signal?.aborted) return;
      const { value, done } = await reader.read();
      buffer += done ? decoder.decode() : decoder.decode(value, { stream: true });
      let newline: number;
      while ((newline = buffer.search(/\r?\n/)) !== -1) {
        const line = buffer.slice(0, newline);
        buffer = buffer.slice(newline + (buffer[newline] === '\r' ? 2 : 1));
        if (line === '') {
          if (data.length > 0) yield data.join('\n');
          data = [];
        } else if (line.startsWith('data:')) {
          data.push(line.slice(5).replace(/^ /, ''));
        }
      }
      if (done) {
        if (buffer.startsWith('data:')) data.push(buffer.slice(5).replace(/^ /, ''));
        if (data.length > 0) yield data.join('\n');
        return;
      }
    }
  } finally {
    signal?.removeEventListener('abort', onAbort);
    reader.releaseLock();
  }
}

/** Reads the provider's JSON error body (`{ error: { message, code, status } }`), if there is one. */
export async function readErrorBody(response: Response): Promise<{ code?: string; message?: string }> {
  try {
    const body = (await response.json()) as { error?: { code?: unknown; status?: unknown; message?: unknown; type?: unknown } };
    const error = body.error ?? {};
    const code = [error.code, error.status, error.type].find((value) => typeof value === 'string') as string | undefined;
    return { code, message: typeof error.message === 'string' ? error.message : undefined };
  } catch {
    return {};
  }
}

export const isAbort = (error: unknown) => error instanceof DOMException && error.name === 'AbortError';
