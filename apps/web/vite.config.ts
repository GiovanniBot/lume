import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

// The light theme's page colour (creme): the splash screen and the browser bar before the app paints.
const background = '#FFF6EB';

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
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
