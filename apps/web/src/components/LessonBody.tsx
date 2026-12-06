import { Fragment, useMemo, type ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { parseLesson, type LessonInline } from '../lib/lessonMarkup';
import { blockMarks, splitByMarks, type MarkRange } from '../lib/lessonSelection';
import { CodeBlock } from './CodeBlock';
import { LessonDiagram } from './LessonDiagram';

/** What `LessonBody` needs of a note to highlight it. */
export interface LessonHighlight {
  id: string;
  block: number;
  startOffset: number;
  endOffset: number;
  quote: string;
  createdAt: string;
}

/**
 * A lesson's body as semantic HTML: paragraphs, subtitles (`h2`), lists, **bold**, `inline code`, code blocks and
 * at most one diagram (`LessonDiagram`, the one place Mermaid's SVG is injected). Plain text only, never HTML. Each block carries `data-block="<index>"` and its text sits in the DOM in reading
 * order (nothing else inside a block adds text), so a selection maps to a block and a range of its text
 * (`lib/lessonSelection.ts`). `highlights`: the notes of this lesson, drawn as `<mark data-note="<id>">` where their
 * words still match (the agent may have rewritten the lesson); the first piece of each note is focusable.
 */
export function LessonBody({ body, className, highlights = [] }: { body: string; className?: string; highlights?: readonly LessonHighlight[] }) {
  const blocks = useMemo(() => parseLesson(body), [body]);
  const marks = useMemo(() => blockMarks(body, highlights), [body, highlights]);
  // A note split by inline code or bold is several <mark>s; only its first one takes the keyboard focus.
  const focusable = new Set<string>();
  const renderText = (text: string, offset: number, ranges: readonly MarkRange[]): ReactNode =>
    splitByMarks(text, offset, ranges).map((segment, index) => {
      if (segment.noteId === null) return <Fragment key={index}>{segment.text}</Fragment>;
      const first = !focusable.has(segment.noteId);
      focusable.add(segment.noteId);
      return (
        <NoteMark key={index} noteId={segment.noteId} focusable={first}>
          {segment.text}
        </NoteMark>
      );
    });

  return (
    <div className={cn('flex min-w-0 flex-col gap-4 text-base leading-[1.65]', className)}>
      {blocks.map((block, index) => {
        const ranges = marks.get(index) ?? [];
        if (block.kind === 'diagram') return <LessonDiagram key={index} index={index} source={block.source} description={block.description} />;
        if (block.kind === 'code') {
          return <CodeBlock key={index} data-block={index} code={block.code} className="text-[0.875rem]" renderText={ranges.length ? (text, offset) => renderText(text, offset, ranges) : undefined} />;
        }
        if (block.kind === 'heading') {
          return (
            <h2 key={index} data-block={index} className="mt-3 text-[1.125rem] leading-[1.35]">
              <Inline parts={block.parts} offset={0} renderText={(text, offset) => renderText(text, offset, ranges)} />
            </h2>
          );
        }
        if (block.kind === 'list') {
          let offset = 0;
          return (
            <ul key={index} data-block={index} className="flex list-disc flex-col gap-1.5 pl-6 marker:text-primary">
              {block.items.map((item, itemIndex) => {
                const start = offset;
                offset += item.reduce((sum, part) => sum + part.text.length, 0);
                return (
                  <li key={itemIndex} className="pl-1 whitespace-pre-line">
                    <Inline parts={item} offset={start} renderText={(text, at) => renderText(text, at, ranges)} />
                  </li>
                );
              })}
            </ul>
          );
        }
        return (
          <p key={index} data-block={index} className="whitespace-pre-line">
            <Inline parts={block.parts} offset={0} renderText={(text, offset) => renderText(text, offset, ranges)} />
          </p>
        );
      })}
    </div>
  );
}

/** A highlighted piece of a kept passage. Clicking it (or Enter on the focusable one) opens the note. */
function NoteMark({ noteId, focusable, children }: { noteId: string; focusable: boolean; children: ReactNode }) {
  return (
    <mark
      data-note={noteId}
      tabIndex={focusable ? 0 : undefined}
      role={focusable ? 'button' : undefined}
      aria-haspopup={focusable ? 'dialog' : undefined}
      aria-roledescription={focusable ? 'anotação' : undefined}
      className="cursor-pointer rounded-[3px] bg-note-mark text-inherit [box-decoration-break:clone] [-webkit-box-decoration-break:clone] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      {children}
    </mark>
  );
}

function Inline({ parts, offset, renderText }: { parts: LessonInline[]; offset: number; renderText: (text: string, offset: number) => ReactNode }) {
  let at = offset;
  return parts.map((part, index) => {
    const start = at;
    at += part.text.length;
    const content = renderText(part.text, start);
    if (part.kind === 'code') {
      return (
        <code key={index} className="rounded-sm bg-raised px-1 py-0.5 text-[0.9em] [overflow-wrap:anywhere]">
          {content}
        </code>
      );
    }
    if (part.kind === 'bold') return <strong key={index}>{content}</strong>;
    return <Fragment key={index}>{content}</Fragment>;
  });
}
