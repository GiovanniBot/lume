import type { HTMLAttributes } from 'react';
import { highlight, type TokenKind } from '../lib/highlight';
import { cn } from '@/lib/utils';

const TOKEN: Record<Exclude<TokenKind, 'plain'>, string> = {
  keyword: 'text-code-keyword',
  string: 'text-code-string',
  number: 'text-code-number',
  comment: 'text-code-comment italic',
};

/** A code snippet in JetBrains Mono, lightly coloured, scrolling sideways instead of wrapping. */
export function CodeBlock({ code, className, ...props }: { code: string; className?: string } & Omit<HTMLAttributes<HTMLPreElement>, 'children'>) {
  return (
    <pre
      {...props}
      className={cn(
        'm-0 overflow-x-auto rounded-lg border border-border bg-background p-4 font-mono text-sm leading-[1.6] [tab-size:2] whitespace-pre',
        className,
      )}
      tabIndex={0}
      aria-label="Código"
    >
      <code>
        {highlight(code).map((token, index) =>
          token.kind === 'plain' ? token.text : (
            <span key={index} className={TOKEN[token.kind]}>
              {token.text}
            </span>
          ),
        )}
      </code>
    </pre>
  );
}
