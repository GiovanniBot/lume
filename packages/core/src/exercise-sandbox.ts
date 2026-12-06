import { exerciseRuntime } from './exercise-runtime';

/**
 * The sandbox's own policy: no network at all (no connect-src, so `fetch` fails), scripts only from
 * itself (the inline bootstrap and the blob: scripts it makes), Workers only from blob:.
 */
export const RUNNER_CSP = "default-src 'none'; script-src 'unsafe-inline' blob:; worker-src blob:";

/** The runtime as source text, ready to run on its own in the sandbox. */
export function runtimeSource(): string {
  return exerciseRuntime.toString();
}

/** A string literal safe to put inside an inline `<script>`: no `<` at all, so nothing can close the tag. */
function scriptLiteral(value: string): string {
  return JSON.stringify(value).replace(/</g, '\\u003c');
}

/**
 * The `srcdoc` of the runner iframe. The iframe must be created with `sandbox="allow-scripts"` and never
 * `allow-same-origin`: its origin is opaque, so nothing in it can reach the app's storage, cookies or DOM.
 * It talks to the app only through postMessage, answering to `parentOrigin`.
 */
export function buildRunnerDocument(parentOrigin: string): string {
  const source = runtimeSource();
  // Inlined twice: as code to run now ('unsafe-eval' is not allowed, so no `new Function`), and as text the
  // frame uses to start each Worker.
  const bootstrap = `(${source})().frameMain(window, ${scriptLiteral(source)}, ${scriptLiteral(parentOrigin)});`;
  return [
    '<!doctype html>',
    '<html lang="pt-BR"><head><meta charset="utf-8">',
    `<meta http-equiv="Content-Security-Policy" content="${RUNNER_CSP}">`,
    '<title>Testes do exercício</title></head><body>',
    `<script>${bootstrap.replace(/<\/(script)/gi, '<\\/$1')}</script>`,
    '</body></html>',
  ].join('');
}
