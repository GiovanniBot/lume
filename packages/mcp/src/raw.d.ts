/** Text files bundled at build time (esbuild plugin in scripts/build.ts; Vite does the same in tests). */
declare module '*?raw' {
  const content: string;
  export default content;
}

/** Public defaults baked in at build time (empty when the build had none). */
declare const __LUME_SUPABASE_URL__: string;
declare const __LUME_SUPABASE_ANON_KEY__: string;
