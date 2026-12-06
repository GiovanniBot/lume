import { useMemo } from 'react';
import { CodeBlock } from '../../components/CodeBlock';
import { parsePrompt } from './exerciseText';

/** The agent's prompt as paragraphs, `inline code` and code blocks. Plain text only: nothing becomes HTML. */
export function ExercisePrompt({ text }: { text: string }) {
  const blocks = useMemo(() => parsePrompt(text), [text]);
  return (
    <div className="flex flex-col gap-3">
      {blocks.map((block, index) =>
        block.kind === 'code' ? (
          <CodeBlock key={index} code={block.code} />
        ) : (
          <p key={index} className="whitespace-pre-line">
            {block.parts.map((part, partIndex) => (part.kind === 'code' ? <code key={partIndex}>{part.text}</code> : part.text))}
          </p>
        ),
      )}
    </div>
  );
}
