import { readFileSync } from 'node:fs';
import { TRACKS } from '@lume/core';
import { describe, expect, it } from 'vitest';
import { KINDS } from '../lib/identity';
import tokens from './lume/tokens.json';

const read = (name: string) => readFileSync(new URL(name, import.meta.url), 'utf8');

/** The custom properties declared in the first rule whose selector is exactly `selector`. */
function block(css: string, selector: string): Record<string, string> {
  const start = css.indexOf(`${selector} {`) >= 0 ? css.indexOf(`${selector} {`) : css.indexOf(`${selector}{`);
  if (start < 0) throw new Error(`No ${selector} rule`);
  const body = css.slice(css.indexOf('{', start) + 1, css.indexOf('}', start));
  const vars: Record<string, string> = {};
  for (const [, name, value] of body.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/(--[\w-]+)\s*:\s*([^;]+);?/g)) vars[name!] = value!.trim();
  return vars;
}

const tokensCss = block(read('./lume/tokens.css'), ':root');
const themeCss = read('./lume/theme.css');
const indexCss = read('./index.css');

/** Every variable as the page sees it in one theme: the palette, the designer's aliases, then the app's tokens. */
function theme(dark: boolean): Record<string, string> {
  const vars = {
    ...tokensCss,
    ...block(themeCss, ':root'),
    ...(dark ? block(themeCss, '[data-lume-theme="dark"]') : {}),
    ...block(indexCss, ':root'),
    ...(dark ? block(indexCss, "[data-lume-theme='dark']") : {}),
  };
  const resolve = (value: string, depth = 0): string =>
    depth > 8 ? value : value.replace(/var\((--[\w-]+)\)/g, (_, name: string) => resolve(vars[name] ?? '', depth + 1));
  return Object.fromEntries(Object.entries(vars).map(([name, value]) => [name, resolve(value).toLowerCase()]));
}

function luminance(hex: string): number {
  const full = hex.length === 4 ? `#${[...hex.slice(1)].map((c) => c + c).join('')}` : hex;
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => parseInt(full.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [x = 0, y = 0] = [luminance(a), luminance(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
}

/**
 * Colour as a map: every module, kind of content and screen accent (`--module-js`, `--kind-lesson`, `--area-map`).
 * Its ink is text, 4.5:1; its mark is an icon or a bar, 3:1; both on every surface it sits on and on its own tint.
 */
const IDENTITIES = [...TRACKS.map((id) => `--module-${id}`), ...KINDS.map((id) => `--kind-${id}`), ...['map', 'trails', 'settings'].map((id) => `--area-${id}`)];
const SURFACES = ['--background', '--card', '--raised', '--highlight', '--popover'];

/** Text (and icons read as text) on its grounds: WCAG AA for normal text, 4.5:1. */
const TEXT: [string, string[]][] = [
  ['--foreground', ['--background', '--card', '--raised', '--highlight', '--popover']],
  ['--muted-foreground', ['--background', '--card', '--raised', '--highlight', '--popover']],
  ['--primary', ['--background', '--card', '--highlight']],
  ['--primary-foreground', ['--primary', '--primary-strong']],
  ['--destructive', ['--background', '--card', '--popover']],
  ['--destructive-foreground', ['--destructive']],
  ['--success', ['--background', '--card']],
  ['--success-foreground', ['--success']],
  ['--placeholder', ['--background']],
  ['--code-keyword', ['--background']],
  ['--code-string', ['--background']],
  ['--code-number', ['--background']],
  ['--code-comment', ['--background']],
  ['--code-function', ['--background']],
  // A kept passage of a base ("anotações"): its text, inline code and code colours stay readable on the highlight.
  ['--foreground', ['--note-mark']],
  ['--muted-foreground', ['--note-mark']],
  ['--code-keyword', ['--note-mark']],
  ['--code-string', ['--note-mark']],
  ['--code-number', ['--note-mark']],
  ['--code-function', ['--note-mark']],
  ...IDENTITIES.map((id): [string, string[]] => [`${id}-ink`, [...SURFACES, `${id}-soft`]]),
];

/** Controls, focus and meaningful graphics: 3:1 against what is next to them. */
const GRAPHICS: [string, string[]][] = [
  ['--ring', ['--background', '--card', '--raised', '--highlight']],
  ['--input', ['--background', '--card']],
  ['--primary', ['--background', '--card']],
  ['--mastery-green', ['--background', '--card']],
  ['--mastery-yellow', ['--background', '--card']],
  ['--mastery-red', ['--background', '--card']],
  // A code comment inside a highlighted passage: muted on purpose, still 3:1.
  ['--code-comment', ['--note-mark']],
  ...IDENTITIES.map((id): [string, string[]] => [id, [...SURFACES, `${id}-soft`]]),
];

describe.each([
  ['light', false],
  ['dark', true],
])('the %s theme', (_name, dark) => {
  const vars = theme(dark);
  const check = (pairs: [string, string[]][], minimum: number) => {
    for (const [fore, grounds] of pairs) {
      for (const ground of grounds) {
        const ratio = contrast(vars[fore] ?? '', vars[ground] ?? '');
        expect(ratio, `${fore} (${vars[fore]}) on ${ground} (${vars[ground]}): ${ratio.toFixed(2)}`).toBeGreaterThanOrEqual(minimum);
      }
    }
  };

  it('every colour the checks use is a plain hex value', () => {
    for (const name of new Set([...TEXT, ...GRAPHICS].flatMap(([fore, grounds]) => [fore, ...grounds]))) {
      expect(vars[name], name).toMatch(/^#[0-9a-f]{3,6}$/);
    }
  });

  it('text reaches 4.5:1', () => check(TEXT, 4.5));
  it('controls, focus and mastery colours reach 3:1', () => check(GRAPHICS, 3));
});

describe('tokens.json', () => {
  it('has the same colours as tokens.css', () => {
    for (const [name, value] of Object.entries(tokens.colors)) expect(tokensCss[`--lume-${name}`]?.toLowerCase(), name).toBe(value.toLowerCase());
    const cssColours = Object.values(tokensCss).filter((value) => value.startsWith('#'));
    expect(cssColours).toHaveLength(Object.keys(tokens.colors).length);
  });

  it('has the same font families as tokens.css', () => {
    expect(tokensCss['--lume-display']).toMatch(new RegExp(`^"?${tokens.fonts.display}"?,`));
    expect(tokensCss['--lume-body']).toMatch(new RegExp(`^"?${tokens.fonts.body}"?,`));
    expect(tokensCss['--lume-code']).toMatch(new RegExp(`^"?${tokens.fonts.code}"?,`));
  });

  it('keeps the spacing scale', () => {
    expect(tokens.spacing).toEqual([4, 8, 12, 16, 24, 32, 48]);
  });
});
