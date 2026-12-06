// Supabase Edge Function: the remote Lume MCP server that ChatGPT, Claude and other agents add by URL.
// The handler lives in packages/mcp/src/remote.ts and reaches Deno as a generated bundle
// (`npm run build:edge -w @lume/mcp`). Deploy with `verify_jwt = false` (see supabase/config.toml):
// discovery and the 401 that starts the OAuth sign-in must reach this code without a JWT.
import { createRemoteHandler } from './lume-mcp.js';

function env(name: string): string | undefined {
  return Deno.env.get(name)?.trim() || undefined;
}

const supabaseUrl = env('SUPABASE_URL');
const anonKey = env('SUPABASE_ANON_KEY') ?? env('SUPABASE_PUBLISHABLE_KEY');
if (!supabaseUrl || !anonKey) {
  throw new Error('SUPABASE_URL e SUPABASE_ANON_KEY (ou SUPABASE_PUBLISHABLE_KEY) são necessários.');
}

const authorizationServer = env('MCP_AUTH_ISSUER');

Deno.serve(
  createRemoteHandler({
    supabaseUrl,
    anonKey,
    resourceUrl: env('MCP_RESOURCE_URL') ?? `${supabaseUrl.replace(/\/+$/, '')}/functions/v1/mcp`,
    ...(authorizationServer ? { authorizationServer } : {}),
  }),
);
