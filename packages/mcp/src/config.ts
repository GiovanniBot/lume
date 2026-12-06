import { homedir } from 'node:os';
import { join } from 'node:path';

export type Config =
  | { mode: 'cloud'; supabaseUrl: string; supabaseAnonKey: string; token: string }
  | { mode: 'local'; packFile: string; reason: string };

const baked = {
  url: typeof __LUME_SUPABASE_URL__ === 'string' ? __LUME_SUPABASE_URL__ : '',
  key: typeof __LUME_SUPABASE_ANON_KEY__ === 'string' ? __LUME_SUPABASE_ANON_KEY__ : '',
};

export const DEFAULT_PACK_FILE = join(homedir(), 'lume', 'perguntas.lume-pack.json');

/**
 * Cloud mode needs the learner's token plus the project URL and anon key (env, or public
 * defaults baked in at build time). Without a token the server works on a local pack file.
 */
export function loadConfig(env: NodeJS.ProcessEnv): Config {
  const token = env.LUME_TOKEN?.trim();
  const supabaseUrl = env.LUME_SUPABASE_URL?.trim() || baked.url;
  const supabaseAnonKey = env.LUME_SUPABASE_ANON_KEY?.trim() || baked.key;
  const packFile = env.LUME_PACK_FILE?.trim() || DEFAULT_PACK_FILE;

  if (token && supabaseUrl && supabaseAnonKey) return { mode: 'cloud', supabaseUrl, supabaseAnonKey, token };
  if (token) {
    throw new Error('LUME_TOKEN foi definido, mas faltam LUME_SUPABASE_URL e LUME_SUPABASE_ANON_KEY para o modo nuvem.');
  }
  return { mode: 'local', packFile, reason: 'sem LUME_TOKEN' };
}
