import { useId, type InputHTMLAttributes, type ReactNode } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  /** Short help under the field. */
  hint?: ReactNode;
  error?: string | null;
}

/** A labelled input with an optional hint or error underneath. */
export function TextField({ label, hint, error, className, ...input }: TextFieldProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} aria-invalid={error ? true : undefined} aria-describedby={hint || error ? hintId : undefined} {...input} />
      {(error || hint) && (
        <p id={hintId} className={cn('text-sm text-muted-foreground', error && 'text-destructive')}>
          {error ?? hint}
        </p>
      )}
    </div>
  );
}
