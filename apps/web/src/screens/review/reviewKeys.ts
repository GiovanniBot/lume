export type ReviewKeyAction = { type: 'leave' } | { type: 'select'; index: number } | { type: 'confirm' } | { type: 'continue' } | null;

interface ReviewKeyInput {
  key: string;
  /** Alt, Ctrl or Meta held: leave the browser's shortcuts alone. */
  modifier: boolean;
  /** Focus is on a control with its own keys (the header's "Sair"): Enter and Space work natively there. */
  onOwnControl: boolean;
  /** Whether the current answer was already confirmed. */
  answered: boolean;
  optionCount: number;
}

/** The review's keyboard: 1–5 select, Enter confirms and then continues, Escape leaves (answers are saved). */
export function reviewKeyAction({ key, modifier, onOwnControl, answered, optionCount }: ReviewKeyInput): ReviewKeyAction {
  if (modifier) return null;
  if (key === 'Escape') return { type: 'leave' };
  if (onOwnControl) return null;
  const number = Number(key);
  if (!answered && Number.isInteger(number) && number >= 1 && number <= optionCount) return { type: 'select', index: number - 1 };
  if (key === 'Enter') return answered ? { type: 'continue' } : { type: 'confirm' };
  return null;
}
