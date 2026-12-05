import { Minus, Plus } from 'lucide-react';
import styles from './Stepper.module.css';

interface StepperProps {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  /** How the value reads, e.g. "10 conceitos". */
  format?: (value: number) => string;
}

/** A number picker with big touch targets, for small ranges like the daily goal. */
export function Stepper({ label, value, min, max, onChange, format = String }: StepperProps) {
  return (
    <div className={styles.stepper} role="group" aria-label={label}>
      <button
        type="button"
        className={styles.step}
        onClick={() => onChange(Math.max(min, value - 1))}
        disabled={value <= min}
        aria-label={`Diminuir ${label.toLowerCase()}`}
      >
        <Minus size={20} />
      </button>
      <output className={styles.value} aria-live="polite">
        {format(value)}
      </output>
      <button
        type="button"
        className={styles.step}
        onClick={() => onChange(Math.min(max, value + 1))}
        disabled={value >= max}
        aria-label={`Aumentar ${label.toLowerCase()}`}
      >
        <Plus size={20} />
      </button>
    </div>
  );
}
