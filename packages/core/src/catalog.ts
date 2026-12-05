import rawCatalog from './catalog/concepts.json' with { type: 'json' };
import type { Area, Concept } from './types';

interface CatalogEntry {
  id: string;
  area: Area;
  position: number;
  title: string;
  summary: string;
  prerequisites: string[];
}

/**
 * The global concept catalog. `concepts.json` is the single source: the web app's local
 * mode reads it from here and `supabase/scripts/generate-seed.ts` turns it into the seed migration.
 */
export const CONCEPT_CATALOG: readonly Concept[] = (rawCatalog as CatalogEntry[]).map((entry) => ({
  ...entry,
  ownerId: null,
}));
