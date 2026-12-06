import { Fragment, type HTMLAttributes, type ReactNode } from 'react';
import { highlight, type TokenKind } from '../lib/highlight';
import { cn } from '@/lib/utils';

const TOKEN: Record<Exclude<TokenKind, 'plain'>, string> = {
  keyword: 'text-code-keyword',
  string: 'text-code-string',
  number: 'text-code-number',
  comment: 'text-code-comment italic',
};

/**
 * A code snippet in JetBrains Mono, lightly coloured, scrolling sideways instead of wrapping. `renderText` draws a
 * token's text given where it starts in the code (a lesson highlights kept passages this way); by default, as is.
 */
export function CodeBlock({
  code,
  className,
  renderText,
  ...props
}: { code: string; className?: string; renderText?: (text: string, offset: number) => ReactNode } & Omit<HTMLAttributes<HTMLPreElement>, 'children'>) {
  const tokens = highlight(code);
  const starts: number[] = [];
  tokens.reduce((start, token) => {
    starts.push(start);
    return start + token.text.length;
  }, 0);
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
        {tokens.map((token, index) => {
          const text = renderText ? renderText(token.text, starts[index]!) : token.text;
          return token.kind === 'plain' ? (
            <Fragment key={index}>{text}</Fragment>
          ) : (
            <span key={index} className={TOKEN[token.kind]}>
              {text}
            </span>
          );
        })}
      </code>
    </pre>
  );
}
