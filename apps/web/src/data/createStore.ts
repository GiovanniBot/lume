import type { DataStore } from './DataStore';
import { LocalStore } from './local/LocalStore';

export interface StoreEnv {
  VITE_SUPABASE_URL?: string;
  VITE_SUPABASE_ANON_KEY?: string;
}

/**
 * Supabase when both variables are set (see .env.example); otherwise local mode.
 * The Supabase client is loaded only when needed, so local mode doesn't download it.
 */
export async function createStore(env: StoreEnv): Promise<DataStore> {
  const url = env.VITE_SUPABASE_URL?.trim();
  const anonKey = env.VITE_SUPABASE_ANON_KEY?.trim();
  if (!url || !anonKey) return new LocalStore();
  const { SupabaseStore } = await import('./supabase/SupabaseStore');
  return new SupabaseStore(url, anonKey);
}
