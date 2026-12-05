import { describe, expect, it } from 'vitest';
import { createStore } from './createStore';

describe('createStore', () => {
  it('uses local mode without Supabase settings', async () => {
    expect((await createStore({})).mode).toBe('local');
    expect((await createStore({ VITE_SUPABASE_URL: 'https://x.supabase.co', VITE_SUPABASE_ANON_KEY: '  ' })).mode).toBe('local');
  });

  it('uses Supabase when both settings exist', async () => {
    const store = await createStore({ VITE_SUPABASE_URL: 'https://example.supabase.co', VITE_SUPABASE_ANON_KEY: 'anon-key' });
    expect(store.mode).toBe('cloud');
  });
});
