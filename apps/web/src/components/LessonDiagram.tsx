import { useEffect, useId, useRef, useState, type CSSProperties } from 'react';
import type { Mermaid, MermaidConfig } from 'mermaid';
import { cn } from '@/lib/utils';
import { useTheme, type Theme } from '../lib/appearance';
import { CodeBlock } from './CodeBlock';

/** What the diagram is doing: waiting to be on screen or for Mermaid, drawn, or it could not be drawn. */
type Status = 'waiting' | 'drawn' | 'failed';

let loading: Promise<Mermaid> | null = null;
/** Mermaid, loaded on first use only (its own lazy chunks, cached by the service worker once seen). */
function loadMermaid(): Promise<Mermaid> {
  loading ??= import('mermaid').then((module) => module.default);
  // Offline the first time: forget the failure, so a later diagram can try again.
  loading.catch(() => {
    loading = null;
  });
  return loading;
}

/** Mermaid's configuration is global: renders go one after another, each with the theme it was asked for. */
let queue: Promise<unknown> = Promise.resolve();

/** A colour token of the theme on screen, as Mermaid's colour library reads it (hex), or `fallback`. */
function token(name: string, fallback: string): string {
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return /^#[0-9a-f]{3,8}$/i.test(value) ? value : fallback;
}

/**
 * Mermaid's `base` theme fed with Lume's tokens, read at render time so they are the current theme's: nodes on the
 * raised surface with the input edge, text in the text colour, lines in the base's kind colour, Nunito Sans.
 * The fallbacks are the light theme's values.
 */
function mermaidConfig(theme: Theme): MermaidConfig {
  const surface = token('--card', '#FFFFFF');
  const raised = token('--raised', '#FBEDE0');
  const text = token('--foreground', '#3D1D10');
  const muted = token('--muted-foreground', '#7A5646');
  const edge = token('--input', '#A88670');
  const border = token('--border', '#EED9C5');
  const primary = token('--primary', '#AD311B');
  const line = token('--kind-lesson', '#2F64D6');
  const font = getComputedStyle(document.documentElement).getPropertyValue('--lume-body').trim() || '"Nunito Sans", Arial, sans-serif';
  return {
    startOnLoad: false,
    securityLevel: 'strict',
    theme: 'base',
    // A syntax error throws instead of drawing Mermaid's own error picture: the figure shows its fallback.
    suppressErrorRendering: true,
    fontFamily: font,
    // The drawing keeps its natural size; the figure fits it to the column (see READABLE_MIN).
    flowchart: { useMaxWidth: false },
    sequence: { useMaxWidth: false },
    themeVariables: {
      darkMode: theme === 'dark',
      fontFamily: font,
      fontSize: '16px',
      background: surface,
      textColor: text,
      // Flowcharts.
      primaryColor: raised,
      primaryTextColor: text,
      primaryBorderColor: edge,
      mainBkg: raised,
      nodeBorder: edge,
      nodeTextColor: text,
      secondaryColor: surface,
      tertiaryColor: surface,
      clusterBkg: surface,
      clusterBorder: border,
      titleColor: text,
      lineColor: line,
      edgeLabelBackground: surface,
      // Sequence diagrams.
      actorBkg: raised,
      actorBorder: edge,
      actorTextColor: text,
      actorLineColor: border,
      signalColor: line,
      signalTextColor: text,
      labelBoxBkgColor: raised,
      labelBoxBorderColor: edge,
      labelTextColor: text,
      loopTextColor: muted,
      noteBkgColor: surface,
      noteBorderColor: border,
      noteTextColor: text,
      activationBkgColor: surface,
      activationBorderColor: primary,
      sequenceNumberColor: surface,
    },
  };
}

/**
 * A drawing shrinks to the column, but never below this width (or its own, if smaller): past that, on phones, the
 * figure scrolls sideways instead of making the labels too small to read.
 */
const READABLE_MIN = 520;

/** The natural width of Mermaid's drawing (its viewBox), or `null`. */
function naturalWidth(svg: string): number | null {
  const match = /viewBox="[\d.eE+-]+[\s,]+[\d.eE+-]+[\s,]+([\d.eE+]+)/.exec(svg);
  const width = match ? Number(match[1]) : NaN;
  return Number.isFinite(width) && width > 0 ? Math.ceil(width) : null;
}

/**
 * A ```mermaid block of a base, drawn by Mermaid (`flowchart` or `sequenceDiagram`, checked by `@lume/core` when the
 * agent saves the base). The figure shows at once, with its room reserved and the `accDescr` sentence as the caption;
 * Mermaid is only loaded once the figure is near the screen, and the drawing fades in (opacity only, nothing moves).
 * It is drawn again with the new colours when the theme changes. If Mermaid can't load (offline the first time) or the
 * source doesn't parse, the caption stays, with a quiet line and the source in a closed `<details>`.
 *
 * `index` is the block's `data-block`: diagrams keep their place in the block order, but notes never anchor here
 * (`data-diagram`, see `lib/lessonSelection.ts`).
 */
export function LessonDiagram({ source, description, index }: { source: string; description: string | null; index: number }) {
  const theme = useTheme();
  const figure = useRef<HTMLElement>(null);
  const [near, setNear] = useState(false);
  const [svg, setSvg] = useState<string | null>(null);
  const [status, setStatus] = useState<Status>('waiting');
  const id = `lume-diagram-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;

  useEffect(() => {
    const element = figure.current;
    if (!element || typeof IntersectionObserver === 'undefined') {
      setNear(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setNear(true);
          observer.disconnect();
        }
      },
      { rootMargin: '400px 0px' },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!near) return;
    let cancelled = false;
    const draw = async () => {
      const mermaid = await loadMermaid();
      if (cancelled) return;
      mermaid.initialize(mermaidConfig(theme));
      try {
        const { svg: drawn } = await mermaid.render(id, source);
        return drawn;
      } finally {
        // Mermaid draws in a temporary element of its own; make sure none is left behind.
        document.getElementById(`d${id}`)?.remove();
      }
    };
    const run = queue.then(draw);
    queue = run.catch(() => undefined);
    run.then(
      (drawn) => {
        if (cancelled || drawn === undefined) return;
        setSvg(drawn);
        setStatus('drawn');
      },
      () => {
        if (cancelled) return;
        setSvg(null);
        setStatus('failed');
      },
    );
    return () => {
      cancelled = true;
    };
  }, [near, theme, source, id]);

  const label = description ?? 'Diagrama';
  const natural = svg ? naturalWidth(svg) : null;
  return (
    <figure ref={figure} data-block={index} data-diagram="" className="m-0 flex min-w-0 flex-col gap-2">
      <div className="flex min-h-48 flex-col justify-center overflow-x-auto rounded-xl border border-border bg-card p-4">
        {status === 'failed' ? (
          <p className="text-sm text-muted-foreground">Não foi possível desenhar o diagrama.</p>
        ) : (
          <div
            role="img"
            aria-label={label}
            className={cn(
              'transition-opacity duration-200 ease-lume motion-reduce:transition-none [&_svg]:mx-auto [&_svg]:block [&_svg]:h-auto [&_svg]:max-w-full [&_svg]:min-w-(--diagram-min)',
              status === 'drawn' ? 'opacity-100' : 'opacity-0',
            )}
            style={{ '--diagram-min': natural ? `${Math.min(natural, READABLE_MIN)}px` : '0px' } as CSSProperties}
            // The one use of dangerouslySetInnerHTML in the app: only Mermaid's own output, rendered with
            // securityLevel 'strict' (labels sanitized by Mermaid, no clicks or scripts) from a source the core schema
            // already checked (no HTML tags, links, init directives or styles). See docs/DESIGN.md → LessonDiagram.
            dangerouslySetInnerHTML={svg ? { __html: svg } : undefined}
          />
        )}
      </div>
      {description && (
        // When drawn, the drawing already says the same to screen readers (its aria-label).
        <figcaption className="text-sm text-muted-foreground" aria-hidden={status === 'drawn' || undefined}>
          {description}
        </figcaption>
      )}
      {status === 'failed' && (
        <details className="text-sm">
          <summary className="cursor-pointer text-muted-foreground">Ver o código do diagrama</summary>
          <CodeBlock code={source} className="mt-2 text-[0.8125rem]" />
        </details>
      )}
    </figure>
  );
}
