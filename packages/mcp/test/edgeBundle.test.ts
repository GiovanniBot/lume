import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import { EDGE_BUNDLE_PATH, buildEdgeBundle } from '../scripts/build';

describe('Edge Function bundle', () => {
  it('matches packages/mcp/src (run `npm run build:edge -w @lume/mcp` if not)', async () => {
    const committed = (await readFile(EDGE_BUNDLE_PATH, 'utf8')).replace(/\r\n/g, '\n');
    const fresh = await buildEdgeBundle();
    // Compare sizes first so a stale bundle fails with a short message, not a 1 MB diff.
    expect(committed.length, 'supabase/functions/mcp/lume-mcp.js is stale').toBe(fresh.length);
    expect(committed === fresh, 'supabase/functions/mcp/lume-mcp.js is stale').toBe(true);
  }, 60_000);
});
