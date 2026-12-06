import { useMemo, type ReactNode } from 'react';
import { CodeBlock } from '../../components/CodeBlock';
import { parsePrompt } from './exerciseText';

/**
 * The agent's prompt as paragraphs, `inline code` and code blocks. Plain text only: nothing becomes HTML.
 * `trailing` goes at the end of the last paragraph (the tutor's caret while a reply streams).
 */
export function ExercisePrompt({ text, trailing }: { text: string; trailing?: ReactNode }) {
  const blocks = useMemo(() => parsePrompt(text), [text]);
  const last = blocks.at(-1);
  return (
    <div className="flex min-w-0 flex-col gap-3">
      {blocks.map((block, index) =>
        block.kind === 'code' ? (
          <CodeBlock key={index} code={block.code} />
        ) : (
          <p key={index} className="whitespace-pre-line">
            {block.parts.map((part, partIndex) => (part.kind === 'code' ? <code key={partIndex}>{part.text}</code> : part.text))}
            {block === last && trailing}
          </p>
        ),
      )}
      {(!last || last.kind === 'code') && trailing}
    </div>
  );
}
