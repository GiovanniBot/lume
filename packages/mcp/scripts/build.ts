// Bundles the MCP server into one runnable file: `node dist/index.js`.
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build, type Plugin } from 'esbuild';

/** `import text from './file.md?raw'`: the file's content as a string (what Vite does in tests). */
const rawText: Plugin = {
  name: 'raw-text',
  setup(context) {
    context.onResolve({ filter: /\?raw$/ }, (args) => ({
      path: resolve(args.resolveDir, args.path.replace(/\?raw$/, '')),
      namespace: 'raw-text',
    }));
    context.onLoad({ filter: /.*/, namespace: 'raw-text' }, async (args) => ({
      contents: await readFile(args.path, 'utf8'),
      loader: 'text',
    }));
  },
};

export async function buildServer(outfile = fileURLToPath(new URL('../dist/index.js', import.meta.url))): Promise<void> {
  await build({
    entryPoints: [fileURLToPath(new URL('../src/index.ts', import.meta.url))],
    outfile,
    bundle: true,
    platform: 'node',
    format: 'esm',
    target: 'node20',
    legalComments: 'none',
    minify: true,
    logLevel: 'warning',
    // Some dependencies are CommonJS and call require(); give the ESM bundle one.
    banner: {
      js: "#!/usr/bin/env node\nimport { createRequire as __lumeCreateRequire } from 'node:module';\nconst require = __lumeCreateRequire(import.meta.url);",
    },
    plugins: [rawText],
    define: {
      // Public project defaults, only if the build machine has them (none exist yet).
      __LUME_SUPABASE_URL__: JSON.stringify(process.env.LUME_SUPABASE_URL ?? ''),
      __LUME_SUPABASE_ANON_KEY__: JSON.stringify(process.env.LUME_SUPABASE_ANON_KEY ?? ''),
    },
  });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  await buildServer();
}
