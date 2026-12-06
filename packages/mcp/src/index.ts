import { createClient } from '@supabase/supabase-js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import type { Backend } from './backend';
import { loadConfig } from './config';
import { FileBackend } from './fileBackend';
import { createServer } from './server';
import { SupabaseBackend } from './supabaseBackend';

async function main() {
  const config = loadConfig(process.env);
  let backend: Backend;
  if (config.mode === 'cloud') {
    const client = createClient(config.supabaseUrl, config.supabaseAnonKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
    backend = new SupabaseBackend(client, config.token);
  } else {
    backend = new FileBackend(config.packFile);
  }
  await createServer(backend).connect(new StdioServerTransport());
  // stdout is the protocol channel; humans read stderr.
  console.error(
    config.mode === 'cloud' ? 'Lume MCP: modo nuvem.' : `Lume MCP: modo local (${config.reason}), pacote em ${config.packFile}`,
  );
}

main().catch((error: unknown) => {
  console.error(`Lume MCP não iniciou: ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
});
