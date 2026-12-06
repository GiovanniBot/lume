import { TEXT_LIMITS, charLength } from '@lume/core';
import { useId, type Ref } from 'react';
import { cn } from '@/lib/utils';

/** The counter shows from this many characters before the limit. */
const COUNTER_FROM = 150;

/**
 * The learner's comment on a note: a labelled textarea (the TutorChat review card's field), at most
 * `TEXT_LIMITS.noteComment` characters, with a counter once the limit is near.
 */
export function NoteCommentField({
  value,
  onChange,
  label = 'Seu comentário',
  disabled = false,
  className,
  ref,
}: {
  value: string;
  onChange: (value: string) => void;
  label?: string;
  disabled?: boolean;
  className?: string;
  ref?: Ref<HTMLTextAreaElement>;
}) {
  const id = useId();
  const used = charLength(value);
  const left = TEXT_LIMITS.noteComment - used;
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-sm font-bold">
          {label}
        </label>
        {left <= COUNTER_FROM && (
          <span className={cn('text-xs tabular-nums', left < 0 ? 'font-bold text-destructive' : 'text-muted-foreground')} aria-live="polite">
            {left >= 0 ? `${left} ${left === 1 ? 'caractere restante' : 'caracteres restantes'}` : `${-left} a mais`}
          </span>
        )}
      </div>
      <textarea
        ref={ref}
        id={id}
        rows={4}
        value={value}
        disabled={disabled}
        aria-invalid={left < 0 || undefined}
        placeholder="O que chamou sua atenção, ou o que ficou confuso?"
        onChange={(event) => onChange(event.target.value)}
        className="min-h-24 w-full resize-y rounded-lg border border-input bg-background px-3 py-2 text-[0.9375rem] leading-6 transition-[border-color,box-shadow] duration-200 ease-lume placeholder:text-placeholder focus-visible:border-primary focus-visible:shadow-[0_0_0_3px_var(--accent)] focus-visible:outline-none disabled:opacity-55 aria-invalid:border-destructive"
      />
    </div>
  );
}
