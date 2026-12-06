// Types for the generated lume-mcp.js (see packages/mcp/src/remote.ts, the source of truth).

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
  /** Checks an OAuth access token; default: supabase-js `auth.getClaims` (JWKS). */
  verifyAccessToken?: (token: string) => Promise<AccessTokenClaims | null>;
  /** The fetch every Supabase call goes through. Default: the global one. */
  fetch?: typeof fetch;
}

/** The remote Lume MCP server: stateless Streamable HTTP with JSON responses, behind OAuth 2.1. */
export function createRemoteHandler(config: RemoteConfig): (req: Request) => Promise<Response>;
