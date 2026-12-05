// Regenerates the concept seed migration from the catalog in packages/core.
// Run with `npm run generate:seed -w @lume/db` (Node 24 runs TypeScript directly).
import { writeFileSync } from 'node:fs';
import { SEED_PATH, buildSeedSql, readCatalog } from './seed-sql.ts';

writeFileSync(SEED_PATH, buildSeedSql(readCatalog()));
console.log(`Wrote ${SEED_PATH}`);
