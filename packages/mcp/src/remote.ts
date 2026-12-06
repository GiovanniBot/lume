// The remote MCP server: one handler from a Web `Request` to a `Response`, for any runtime with
// Web APIs (the Supabase Edge Function runs it in Deno; tests run it in Node). No `node:*` here.
import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
import { createClient } from '@supabase/supabase-js';
import { createServer } from './server';
import { SupabaseBackend } from './supabaseBackend';

/** What the handler needs from a verified access token. */
export interface AccessTokenClaims {
  sub: string;
  role: string;
}

export interface RemoteConfig {
  supabaseUrl: string;
  anonKey: string;
  /** Public URL of this server, e.g. `https://<ref>.supabase.co/functions/v1/mcp`. */
  resourceUrl: string;
  /** OAuth issuer the clients sign in with. Default: `<supabaseUrl>/auth/v1`. */
  authorizationServer?: string;
  /**
   * Checks an OAuth access token and returns its claims, or `null` when it is not valid.
   * Default: supabase-js `auth.getClaims` (JWKS). Injectable for tests.
   */
  verifyAccessToken?: (token: string) => Promise<AccessTokenClaims | null>;
  /** The fetch every Supabase call goes through. Default: the global one. */
  fetch?: typeof fetch;
}

/** Personal agent keys, the fallback for clients without OAuth. */
const AGENT_KEY_PREFIX = 'lume_';
const METADATA_PATH = '/.well-known/oauth-protected-resource';

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type, Accept, Mcp-Session-Id, Mcp-Protocol-Version, Last-Event-ID',
  'Access-Control-Expose-Headers': 'Mcp-Session-Id, Mcp-Protocol-Version, WWW-Authenticate',
  'Access-Control-Max-Age': '86400',
};

const NO_SESSION_STORAGE = { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false };

function withCors(response: Response): Response {
  const headers = new Headers(response.headers);
  for (const [name, value] of Object.entries(CORS_HEADERS)) headers.set(name, value);
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

function json(status: number, body: unknown, headers: Record<string, string> = {}): Response {
  return withCors(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...headers } }));
}

function isMetadataPath(pathname: string): boolean {
  const path = pathname.replace(/\/+$/, '');
  return path.includes(METADATA_PATH) || path.endsWith('/oauth-protected-resource');
}

/** The token from `Authorization: Bearer <token>`, or `null`. Tokens are never read from the query string. */
function bearerToken(req: Request): string | null {
  const match = req.headers.get('Authorization')?.match(/^Bearer\s+(\S+)\s*$/i);
  return match?.[1] ?? null;
}

/** Verifies a Supabase user JWT with the project's signing keys (JWKS), through supabase-js. */
function defaultVerifier(config: RemoteConfig): (token: string) => Promise<AccessTokenClaims | null> {
  const client = createClient(config.supabaseUrl, config.anonKey, {
    auth: NO_SESSION_STORAGE,
    ...(config.fetch ? { global: { fetch: config.fetch } } : {}),
  });
  return async (token) => {
    try {
      const { data, error } = await client.auth.getClaims(token);
      if (error || !data) return null;
      const { sub, role } = data.claims;
      return typeof sub === 'string' && typeof role === 'string' ? { sub, role } : null;
    } catch {
      return null;
    }
  };
}

/**
 * The remote Lume MCP server (stateless Streamable HTTP with JSON responses), protected by OAuth 2.1
 * per the MCP authorization spec: it serves its protected-resource metadata (RFC 9728) and answers
 * 401 with a pointer to it. An OAuth access token runs the tools as that learner (RLS-scoped);
 * a personal agent key (`lume_...`) still works for clients without OAuth.
 */
export function createRemoteHandler(config: RemoteConfig): (req: Request) => Promise<Response> {
  const resourceUrl = config.resourceUrl.replace(/\/+$/, '');
  const authorizationServer = config.authorizationServer ?? `${config.supabaseUrl.replace(/\/+$/, '')}/auth/v1`;
  const metadataUrl = `${resourceUrl}${METADATA_PATH}`;
  const verify = config.verifyAccessToken ?? defaultVerifier(config);
  const global = (headers?: Record<string, string>) => ({
    ...(headers ? { headers } : {}),
    ...(config.fetch ? { fetch: config.fetch } : {}),
  });

  const unauthorized = (invalidToken: boolean) => {
    const challenge = `Bearer resource_metadata="${metadataUrl}"${invalidToken ? ', error="invalid_token"' : ''}`;
    return json(
      401,
      {
        error: invalidToken ? 'invalid_token' : 'unauthorized',
        error_description: invalidToken
          ? 'O acesso ao Lume não foi aceito (expirou ou foi desfeito). Conecte o Lume de novo.'
          : 'Entre com a sua conta do Lume para usar este servidor.',
      },
      { 'WWW-Authenticate': challenge },
    );
  };

  /** The backend for this request's credentials, or `null` when they are not accepted. */
  async function backendFor(token: string): Promise<SupabaseBackend | null> {
    if (token.startsWith(AGENT_KEY_PREFIX)) {
      // The RPCs check the key; a wrong one comes back as a tool error the agent can explain.
      const client = createClient(config.supabaseUrl, config.anonKey, { auth: NO_SESSION_STORAGE, global: global() });
      return new SupabaseBackend(client, token);
    }
    const claims = await verify(token);
    if (!claims || claims.role !== 'authenticated' || !claims.sub) return null;
    // Runs every RPC as this learner: PostgREST takes the identity from the forwarded JWT.
    const client = createClient(config.supabaseUrl, config.anonKey, {
      auth: NO_SESSION_STORAGE,
      global: global({ Authorization: `Bearer ${token}` }),
    });
    return new SupabaseBackend(client, null);
  }

  return async (req) => {
    const url = new URL(req.url);
    if (req.method === 'OPTIONS') return withCors(new Response(null, { status: 204 }));

    if (isMetadataPath(url.pathname)) {
      if (req.method !== 'GET' && req.method !== 'HEAD') return json(405, { error: 'method_not_allowed' }, { Allow: 'GET, OPTIONS' });
      return json(200, {
        resource: resourceUrl,
        authorization_servers: [authorizationServer],
        bearer_methods_supported: ['header'],
        resource_name: 'Lume',
      });
    }

    const token = bearerToken(req);
    if (!token) return unauthorized(false);
    const backend = await backendFor(token);
    if (!backend) return unauthorized(true);

    if (req.method !== 'POST') {
      // Stateless: no standalone SSE stream (GET) and no session to end (DELETE).
      return json(
        405,
        { jsonrpc: '2.0', error: { code: -32000, message: 'Method not allowed: this server is stateless, use POST.' }, id: null },
        { Allow: 'POST, OPTIONS' },
      );
    }

    // Edge functions keep no state between requests: a fresh server and transport each time.
    const server = createServer(backend);
    const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
    await server.connect(transport);
    try {
      return withCors(await transport.handleRequest(req));
    } finally {
      await server.close();
    }
  };
}
