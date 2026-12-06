import type { PGlite } from '@electric-sql/pglite';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { beforeAll, describe, expect, it } from 'vitest';
import { createDb, createToken, createUser, userQuery } from '../../../supabase/tests/db';
import { createRemoteHandler, type AccessTokenClaims } from '../src/remote';
import { validQuestion } from './fakeBackend';
import { runRpc, type Caller } from './pgliteRpc';

const SUPABASE_URL = 'https://lume-test.supabase.co';
const ANON_KEY = 'anon-key-for-tests';
const RESOURCE_URL = `${SUPABASE_URL}/functions/v1/mcp`;
const METADATA_URL = `${RESOURCE_URL}/.well-known/oauth-protected-resource`;

/** Stand-in access tokens: the injected verifier accepts `user-jwt:<id>`; anything else is invalid. */
const userJwt = (userId: string) => `user-jwt:${userId}`;

async function verifyAccessToken(token: string): Promise<AccessTokenClaims | null> {
  if (token.startsWith('user-jwt:')) return { sub: token.slice('user-jwt:'.length), role: 'authenticated' };
  if (token === 'anon-jwt') return { sub: '', role: 'anon' };
  return null;
}

let db: PGlite;
const rpcCalls: { fn: string; caller: Caller }[] = [];

/**
 * A stand-in for the network: serves PostgREST's `/rest/v1/rpc/<fn>` against PGlite, as the role
 * the Authorization header carries (the anon key, or a learner's JWT). Everything else is a 404.
 */
const fakeFetch: typeof fetch = async (input, init) => {
  const request = new Request(input, init);
  const url = new URL(request.url);
  const match = url.pathname.match(/^\/rest\/v1\/rpc\/(\w+)$/);
  if (url.origin !== SUPABASE_URL || request.method !== 'POST' || !match) return new Response('not found', { status: 404 });
  expect(request.headers.get('apikey')).toBe(ANON_KEY);
  const bearer = request.headers.get('Authorization')?.replace(/^Bearer /, '') ?? '';
  const caller: Caller = bearer.startsWith('user-jwt:') ? { role: 'authenticated', userId: bearer.slice('user-jwt:'.length) } : { role: 'anon' };
  rpcCalls.push({ fn: match[1]!, caller });
  const { data, error } = await runRpc(db, caller, match[1]!, (await request.json()) as Record<string, unknown>);
  if (error) return Response.json({ message: error.message, code: 'P0001', details: null, hint: null }, { status: 400 });
  return Response.json(data);
};

const handler = createRemoteHandler({
  supabaseUrl: SUPABASE_URL,
  anonKey: ANON_KEY,
  resourceUrl: RESOURCE_URL,
  verifyAccessToken,
  fetch: fakeFetch,
});

const mcpHeaders = { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' };
const initialize = {
  jsonrpc: '2.0',
  id: 1,
  method: 'initialize',
  params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'test', version: '1.0.0' } },
};

function post(body: unknown, headers: Record<string, string> = {}): Promise<Response> {
  return handler(new Request(RESOURCE_URL, { method: 'POST', headers: { ...mcpHeaders, ...headers }, body: JSON.stringify(body) }));
}

/** An MCP client (the SDK's own) talking to the handler with the given bearer token. */
async function connect(token: string): Promise<Client> {
  const client = new Client({ name: 'remote-test', version: '1.0.0' });
  await client.connect(
    new StreamableHTTPClientTransport(new URL(RESOURCE_URL), {
      requestInit: { headers: { Authorization: `Bearer ${token}` } },
      fetch: (url, init) => handler(new Request(url, init)),
    }),
  );
  return client;
}

function text(result: Awaited<ReturnType<Client['callTool']>>): string {
  return (result.content as { type: string; text?: string }[]).map((part) => part.text ?? '').join('');
}

beforeAll(async () => {
  db = await createDb();
}, 60_000);

describe('discovery and CORS', () => {
  it('serves the protected-resource metadata', async () => {
    for (const path of ['/.well-known/oauth-protected-resource', '/oauth-protected-resource']) {
      const response = await handler(new Request(`${RESOURCE_URL}${path}`));
      expect(response.status).toBe(200);
      expect(response.headers.get('Access-Control-Allow-Origin')).toBe('*');
      expect(await response.json()).toEqual({
        resource: RESOURCE_URL,
        authorization_servers: [`${SUPABASE_URL}/auth/v1`],
        bearer_methods_supported: ['header'],
        resource_name: 'Lume',
      });
    }
  });

  it('answers preflight requests', async () => {
    const response = await handler(new Request(RESOURCE_URL, { method: 'OPTIONS' }));
    expect(response.status).toBe(204);
    expect(response.headers.get('Access-Control-Allow-Headers')).toMatch(/Authorization/);
    expect(response.headers.get('Access-Control-Allow-Headers')).toMatch(/Mcp-Session-Id/);
    expect(response.headers.get('Access-Control-Expose-Headers')).toMatch(/WWW-Authenticate/);
  });

  it('uses the configured authorization server', async () => {
    const custom = createRemoteHandler({
      supabaseUrl: SUPABASE_URL,
      anonKey: ANON_KEY,
      resourceUrl: `${RESOURCE_URL}/`,
      authorizationServer: 'https://auth.example.com/auth/v1',
      verifyAccessToken,
    });
    const body = (await (await custom(new Request(METADATA_URL))).json()) as Record<string, unknown>;
    expect(body).toMatchObject({ resource: RESOURCE_URL, authorization_servers: ['https://auth.example.com/auth/v1'] });
  });
});

describe('authorization', () => {
  it('asks for a token, pointing at the metadata', async () => {
    const response = await post(initialize);
    expect(response.status).toBe(401);
    expect(response.headers.get('WWW-Authenticate')).toBe(`Bearer resource_metadata="${METADATA_URL}"`);
    expect(response.headers.get('Access-Control-Allow-Origin')).toBe('*');
  });

  it('refuses a token that does not verify, or one that is not a signed-in user', async () => {
    for (const token of ['not-a-jwt', 'anon-jwt']) {
      const response = await post(initialize, { Authorization: `Bearer ${token}` });
      expect(response.status).toBe(401);
      expect(response.headers.get('WWW-Authenticate')).toBe(`Bearer resource_metadata="${METADATA_URL}", error="invalid_token"`);
      expect(await response.json()).toMatchObject({ error: 'invalid_token' });
    }
  });

  it('ignores tokens in the query string', async () => {
    const response = await handler(
      new Request(`${RESOURCE_URL}?access_token=${userJwt('x')}`, { method: 'POST', headers: mcpHeaders, body: JSON.stringify(initialize) }),
    );
    expect(response.status).toBe(401);
  });

  it('has no SSE stream or session to end (stateless)', async () => {
    const userId = await createUser(db);
    for (const method of ['GET', 'DELETE']) {
      const response = await handler(new Request(RESOURCE_URL, { method, headers: { Authorization: `Bearer ${userJwt(userId)}` } }));
      expect(response.status).toBe(405);
    }
  });
});

describe('MCP over HTTP', () => {
  it('answers initialize with JSON and the teaching instructions', async () => {
    const userId = await createUser(db);
    const response = await post(initialize, { Authorization: `Bearer ${userJwt(userId)}` });
    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Type')).toMatch(/application\/json/);
    expect(response.headers.get('Mcp-Session-Id')).toBeNull();
    const body = (await response.json()) as { result: { serverInfo: { name: string }; instructions: string } };
    expect(body.result.serverInfo.name).toBe('lume');
    expect(body.result.instructions).toContain('# Como ensinar no Lume');
  });

  it('runs the tools as the signed-in learner (OAuth path)', async () => {
    const userId = await createUser(db, { display_name: 'Dani' });
    const client = await connect(userJwt(userId));

    const { tools } = await client.listTools();
    expect(tools.map((tool) => tool.name).sort()).toEqual(
      [
        'anotar_no_diario',
        'aposentar_exercicio',
        'aposentar_licao',
        'aposentar_pergunta',
        'atualizar_perfil',
        'como_ensinar',
        'criar_conceito',
        'criar_exercicio',
        'criar_licao',
        'criar_perguntas',
        'ler_contexto',
        'listar_conceitos',
        'listar_exercicios',
        'listar_licoes',
        'listar_perguntas',
      ].sort(),
    );

    rpcCalls.length = 0;
    const context = await client.callTool({ name: 'ler_contexto', arguments: {} });
    expect(context.isError ?? false, text(context)).toBe(false);
    expect(text(context)).toContain('Dani');
    expect(rpcCalls).toEqual([{ fn: 'agent_get_context', caller: { role: 'authenticated', userId } }]);

    const created = await client.callTool({ name: 'criar_perguntas', arguments: { perguntas: [validQuestion] } });
    expect(created.isError ?? false, text(created)).toBe(false);
    expect(await userQuery(db, userId, 'select prompt from public.questions')).toEqual([{ prompt: validQuestion.prompt }]);
    await client.close();
  });

  it('runs the tools with a personal agent key (anon path)', async () => {
    const userId = await createUser(db, { display_name: 'Edu' });
    const client = await connect(await createToken(db, userId));

    rpcCalls.length = 0;
    const context = await client.callTool({ name: 'ler_contexto', arguments: {} });
    expect(context.isError ?? false, text(context)).toBe(false);
    expect(text(context)).toContain('Edu');
    expect(rpcCalls).toEqual([{ fn: 'agent_get_context', caller: { role: 'anon' } }]);
    await client.close();
  });

  it('explains a revoked agent key as a tool error', async () => {
    const client = await connect('lume_' + '0'.repeat(64));
    const context = await client.callTool({ name: 'ler_contexto', arguments: {} });
    expect(context.isError).toBe(true);
    expect(text(context)).toContain('não foi aceita');
    await client.close();
  });
});
