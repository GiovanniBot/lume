import { useMemo } from 'react';
import { cn } from '@/lib/utils';
import { parseLesson, type LessonInline } from '../lib/lessonMarkup';
import { CodeBlock } from './CodeBlock';

/**
 * A lesson's body as semantic HTML: paragraphs, subtitles (`h2`), lists, **bold**, `inline code` and code blocks.
 * Plain text only, never HTML. Each block carries `data-block="<index>"` and its text sits in the DOM in reading
 * order, so a highlight or a note can later point at a block and a range of its text.
 */
export function LessonBody({ body, className }: { body: string; className?: string }) {
  const blocks = useMemo(() => parseLesson(body), [body]);
  return (
    <div className={cn('flex min-w-0 flex-col gap-5 text-[1.0625rem] leading-[1.7] lg:text-[1.125rem]', className)}>
      {blocks.map((block, index) => {
        if (block.kind === 'code') return <CodeBlock key={index} data-block={index} code={block.code} className="text-[0.875rem]" />;
        if (block.kind === 'heading') {
          return (
            <h2 key={index} data-block={index} className="mt-3 text-lg leading-[1.3]">
              <Inline parts={block.parts} />
            </h2>
          );
        }
        if (block.kind === 'list') {
          return (
            <ul key={index} data-block={index} className="flex list-disc flex-col gap-2 pl-6 marker:text-primary">
              {block.items.map((item, itemIndex) => (
                <li key={itemIndex} className="pl-1 whitespace-pre-line">
                  <Inline parts={item} />
                </li>
              ))}
            </ul>
          );
        }
        return (
          <p key={index} data-block={index} className="whitespace-pre-line">
            <Inline parts={block.parts} />
          </p>
        );
      })}
    </div>
  );
}

function Inline({ parts }: { parts: LessonInline[] }) {
  return parts.map((part, index) =>
    part.kind === 'code' ? (
      <code key={index} className="rounded-sm bg-raised px-1 py-0.5 [overflow-wrap:anywhere]">
        {part.text}
      </code>
    ) : part.kind === 'bold' ? (
      <strong key={index}>{part.text}</strong>
    ) : (
      part.text
    ),
  );
}
