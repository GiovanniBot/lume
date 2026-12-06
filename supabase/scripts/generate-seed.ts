// Regenerates the concept seed migration from the catalog in packages/core.
// Run with `npm run generate:seed -w @lume/db`. The catalog uses bundler-style imports that plain Node can't
// resolve, so seed-sql.ts is loaded through Vite's module runner (Vite comes with Vitest).
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { runnerImport } from 'vite';
import type * as SeedSql from './seed-sql.ts';

const { module } = await runnerImport<typeof SeedSql>(fileURLToPath(new URL('./seed-sql.ts', import.meta.url)), {
  configFile: false,
  logLevel: 'warn',
});
writeFileSync(module.SEED_PATH, module.buildSeedSql(module.readCatalog()));
console.log(`Wrote ${module.SEED_PATH}`);
