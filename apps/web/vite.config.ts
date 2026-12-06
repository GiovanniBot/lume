import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

// The light theme's page colour (creme): the splash screen and the browser bar before the app paints.
const background = '#FFF6EB';

/**
 * The output files that only Mermaid needs (the diagram of a base): Mermaid's own lazy chunk and every chunk reached
 * only through it. They stay out of the service worker's precache (Mermaid is several MB, and most learners never meet
 * a diagram); the service worker caches them at runtime the first time a diagram is drawn (src/sw.ts), so a diagram
 * seen once works offline later. Filled by `lazyMermaid` while the bundle is written, read by the precache's
 * manifest transform afterwards.
 */
const mermaidOnlyFiles = new Set<string>();

function lazyMermaid(): Plugin {
  return {
    name: 'lume-lazy-mermaid',
    apply: 'build',
    generateBundle(_, bundle) {
      const chunks = Object.values(bundle).filter((file) => file.type === 'chunk');
      const byName = new Map(chunks.map((chunk) => [chunk.fileName, chunk]));
      const isMermaid = (chunk: (typeof chunks)[number]) => chunk.isDynamicEntry && /[\\/]node_modules[\\/]mermaid[\\/]/.test(chunk.facadeModuleId ?? '');
      /** Every chunk reached from `starts` through static and dynamic imports, never entering `stop`. */
      const reach = (starts: typeof chunks, stop: (chunk: (typeof chunks)[number]) => boolean) => {
        const seen = new Set<string>();
        const visit = (chunk: (typeof chunks)[number] | undefined) => {
          if (!chunk || seen.has(chunk.fileName) || stop(chunk)) return;
          seen.add(chunk.fileName);
          for (const name of [...chunk.imports, ...chunk.dynamicImports]) visit(byName.get(name));
        };
        starts.forEach(visit);
        return seen;
      };
      const app = reach(chunks.filter((chunk) => chunk.isEntry), isMermaid);
      const mermaid = reach(chunks.filter(isMermaid), () => false);
      mermaidOnlyFiles.clear();
      for (const name of mermaid) if (!app.has(name)) mermaidOnlyFiles.add(name);
      if (mermaidOnlyFiles.size === 0) this.warn('Mermaid did not end up in lazy chunks of its own: check LessonDiagram.');
    },
  };
}

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    lazyMermaid(),
    VitePWA({
      // Our own service worker (src/sw.ts): offline app shell plus the reminder's background check.
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      registerType: 'prompt',
      injectRegister: false,
      // The glob below already precaches every icon and the favicon.
      includeManifestIcons: false,
      injectManifest: {
        // Only the Latin font subsets: the app is in Portuguese and the code in English.
        // public/lume/{svg,static}/*.svg (the mascot) match the svg pattern, so it works offline.
        globPatterns: ['**/*.{js,css,html,svg,png,ico}', '**/*-latin-*.woff2'],
        globIgnores: ['**/*-latin-ext-*'],
        // Mermaid's chunks are cached at runtime instead (see mermaidOnlyFiles).
        manifestTransforms: [
          (entries) => ({ manifest: entries.filter((entry) => !mermaidOnlyFiles.has(entry.url.replace(/^\//, ''))), warnings: [] }),
        ],
      },
      manifest: {
        name: 'Lume',
        short_name: 'Lume',
        description: 'Revise programação um pouco todo dia, com perguntas feitas para você.',
        lang: 'pt-BR',
        start_url: '/hoje',
        scope: '/',
        display: 'standalone',
        background_color: background,
        theme_color: background,
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  // 5173 is used by another project on the owner's machine.
  server: { port: 5180, strictPort: true },
  preview: { port: 5181, strictPort: true },
  test: {
    environment: 'node',
    setupFiles: ['fake-indexeddb/auto'],
  },
});
