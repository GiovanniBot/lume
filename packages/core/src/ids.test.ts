import { describe, expect, it } from 'vitest';
import { conceptSlug, personalConceptId } from './ids';

describe('personalConceptId', () => {
  it('appends the first 6 hex chars of sha256(owner id)', async () => {
    // Precomputed with `sha256sum`; the supabase tests check Postgres gives the same id.
    const id = await personalConceptId('closures-na-cozinha', '00000000-0000-0000-0000-000000000001');
    expect(id).toBe('closures-na-cozinha.7ac1b8');
  });

  it('gives different owners different ids for the same slug', async () => {
    const a = await personalConceptId('x-y', '00000000-0000-0000-0000-000000000001');
    const b = await personalConceptId('x-y', '00000000-0000-0000-0000-000000000002');
    expect(a).not.toBe(b);
  });
});

describe('conceptSlug', () => {
  it('drops the personal suffix', () => {
    expect(conceptSlug('closures.a1b2c3')).toBe('closures');
    expect(conceptSlug('js-closures')).toBe('js-closures');
  });
});
