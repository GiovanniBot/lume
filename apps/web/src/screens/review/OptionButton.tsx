import { Check, X } from 'lucide-react';
import { motion, type TargetAndTransition } from 'motion/react';
import { cn } from '@/lib/utils';
import type { OptionState } from './optionState';

// Selecting is quiet; once confirmed, the chosen option pulses when right and shakes when wrong,
// and the right one is revealed.
const ANIMATION: Record<OptionState, TargetAndTransition> = {
  idle: { opacity: 1, scale: 1, x: 0 },
  selected: { opacity: 1, scale: 1, x: 0 },
  chosenRight: { scale: [1, 1.04, 1], transition: { duration: 0.35 } },
  chosenWrong: { x: [0, -10, 10, -7, 7, -3, 0], transition: { duration: 0.4 } },
  revealed: { opacity: 1, scale: [1, 1.02, 1], transition: { duration: 0.35, delay: 0.15 } },
  dimmed: { opacity: 0.45, transition: { duration: 0.2 } },
};

// Every option looks the same until "Confirmar" (only the learner's pick is marked, in the action colour). After:
// green = right, red = my wrong pick, each with an icon and a word too (never colour alone).
const BUTTON: Record<OptionState, string> = {
  idle: 'hover:not-disabled:border-input',
  selected: 'border-primary bg-accent shadow-glow-select',
  chosenRight: 'border-mastery-green bg-mastery-green/10 shadow-glow-green',
  revealed: 'border-mastery-green bg-mastery-green/10',
  chosenWrong: 'border-mastery-red bg-mastery-red/10',
  dimmed: '',
};

const KEY: Record<OptionState, string> = {
  idle: 'bg-raised text-muted-foreground',
  selected: 'bg-primary text-primary-foreground',
  chosenRight: 'bg-mastery-green text-success-foreground',
  revealed: 'bg-mastery-green text-success-foreground',
  chosenWrong: 'bg-mastery-red text-destructive-foreground',
  dimmed: 'bg-raised text-muted-foreground',
};

interface OptionButtonProps {
  index: number;
  text: string;
  state: OptionState;
  onSelect: () => void;
}

export function OptionButton({ index, text, state, onSelect }: OptionButtonProps) {
  const answered = state !== 'idle' && state !== 'selected';
  const icon = state === 'chosenRight' || state === 'revealed' ? <Check size={18} /> : state === 'chosenWrong' ? <X size={18} /> : index + 1;
  const label = state === 'chosenRight' ? ' (sua resposta, certa)' : state === 'chosenWrong' ? ' (sua resposta, errada)' : state === 'revealed' ? ' (resposta certa)' : '';
  const tag = state === 'chosenRight' || state === 'revealed' ? 'Certa' : state === 'chosenWrong' ? 'Sua resposta' : null;
  return (
    <motion.button
      type="button"
      className={cn(
        'flex min-h-14 w-full items-center gap-3 rounded-lg border-[1.5px] border-input/50 bg-card px-4 py-3 text-left font-semibold transition-[border-color,background-color] duration-200 ease-lume disabled:cursor-default',
        BUTTON[state],
      )}
      data-state={state}
      onClick={onSelect}
      disabled={answered}
      aria-pressed={answered ? undefined : state === 'selected'}
      animate={ANIMATION[state]}
      whileTap={answered ? undefined : { scale: 0.98 }}
      aria-label={`${index + 1}. ${text}${label}`}
    >
      <span
        className={cn('grid size-7 flex-none place-items-center rounded-sm text-sm font-extrabold transition-colors duration-200', KEY[state])}
        aria-hidden
      >
        {icon}
      </span>
      <span className="flex-1 font-sans wrap-anywhere">{text}</span>
      {tag && (
        <span
          className={cn(
            'flex-none rounded-full px-2 py-0.5 text-xs font-bold',
            state === 'chosenWrong' ? 'bg-mastery-red/12 text-destructive' : 'bg-mastery-green/12 text-success',
          )}
          aria-hidden
        >
          {tag}
        </span>
      )}
    </motion.button>
  );
}
