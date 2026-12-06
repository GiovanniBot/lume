import { Minus, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface StepperProps {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  /** How the value reads, e.g. "10 conceitos". */
  format?: (value: number) => string;
}

const STEP = 'border-border bg-raised hover:not-disabled:border-primary disabled:opacity-40';

/** A number picker with big touch targets, for small ranges like the daily goal. */
export function Stepper({ label, value, min, max, onChange, format = String }: StepperProps) {
  return (
    <div className="flex items-center gap-3" role="group" aria-label={label}>
      <Button
        variant="secondary"
        size="icon"
        className={STEP}
        onClick={() => onChange(Math.max(min, value - 1))}
        disabled={value <= min}
        aria-label={`Diminuir ${label.toLowerCase()}`}
      >
        <Minus size={20} />
      </Button>
      <output className="flex-1 text-center text-lg leading-normal font-extrabold" aria-live="polite">
        {format(value)}
      </output>
      <Button
        variant="secondary"
        size="icon"
        className={STEP}
        onClick={() => onChange(Math.min(max, value + 1))}
        disabled={value >= max}
        aria-label={`Aumentar ${label.toLowerCase()}`}
      >
        <Plus size={20} />
      </Button>
    </div>
  );
}
