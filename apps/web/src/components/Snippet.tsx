import { cn } from '@/lib/utils';
import { CopyButton } from './CopyButton';

/**
 * Text to paste somewhere else: monospace, scrolls sideways, with a copy button.
 * `wrap`: one long line (a command) breaks to fit instead of scrolling.
 */
export function Snippet({ text, label, wrap = false, className }: { text: string; label: string; wrap?: boolean; className?: string }) {
  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <pre
        className={cn(
          'm-0 overflow-x-auto rounded-lg border border-border bg-background px-4 py-3 font-mono text-[0.8125rem] leading-[1.6] whitespace-pre select-all',
          wrap && 'whitespace-pre-wrap wrap-anywhere',
        )}
        tabIndex={0}
        aria-label={label}
      >
        <code>{text}</code>
      </pre>
      <CopyButton text={text} />
    </div>
  );
}
