import { Check, X } from 'lucide-react';
import { motion, type TargetAndTransition } from 'motion/react';
import type { OptionState } from './optionState';
import styles from './Review.module.css';

// The chosen option pulses when right and shakes when wrong; the right one is revealed.
const ANIMATION: Record<OptionState, TargetAndTransition> = {
  idle: { opacity: 1, scale: 1, x: 0 },
  chosenRight: { scale: [1, 1.04, 1], transition: { duration: 0.35 } },
  chosenWrong: { x: [0, -10, 10, -7, 7, -3, 0], transition: { duration: 0.4 } },
  revealed: { opacity: 1, scale: [1, 1.02, 1], transition: { duration: 0.35, delay: 0.15 } },
  dimmed: { opacity: 0.45, transition: { duration: 0.2 } },
};

interface OptionButtonProps {
  index: number;
  text: string;
  state: OptionState;
  onChoose: () => void;
}

export function OptionButton({ index, text, state, onChoose }: OptionButtonProps) {
  const answered = state !== 'idle';
  const icon = state === 'chosenRight' || state === 'revealed' ? <Check size={18} /> : state === 'chosenWrong' ? <X size={18} /> : index + 1;
  const label = state === 'chosenRight' ? ' (sua resposta, certa)' : state === 'chosenWrong' ? ' (sua resposta, errada)' : state === 'revealed' ? ' (resposta certa)' : '';
  return (
    <motion.button
      type="button"
      className={styles.option}
      data-state={state}
      onClick={onChoose}
      disabled={answered}
      animate={ANIMATION[state]}
      whileTap={answered ? undefined : { scale: 0.98 }}
      aria-label={`${index + 1}. ${text}${label}`}
    >
      <span className={styles.optionKey} aria-hidden>
        {icon}
      </span>
      <span className={styles.optionText}>{text}</span>
    </motion.button>
  );
}
