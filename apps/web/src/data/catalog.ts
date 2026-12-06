import type * as CatalogModule from '@lume/core/catalog';

/** `@lume/core/catalog`: ~1 100 concepts, so it is loaded on demand and kept out of the main chunk. */
export type Catalog = typeof CatalogModule;

let catalog: Promise<Catalog> | undefined;

/** The curriculum catalog, imported once and shared. */
export function loadCatalog(): Promise<Catalog> {
  catalog ??= import('@lume/core/catalog').catch((error: unknown) => {
    // Let the next call retry (e.g. after a failed chunk download while offline).
    catalog = undefined;
    throw error;
  });
  return catalog;
}
