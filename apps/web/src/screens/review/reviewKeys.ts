export type ReviewKeyAction =
  | { type: 'leave' }
  | { type: 'select'; index: number }
  | { type: 'confirm' }
  | { type: 'continue' }
  | { type: 'back' }
  | { type: 'forward' }
  | null;

interface ReviewKeyInput {
  key: string;
  /** Alt, Ctrl or Meta held: leave the browser's shortcuts alone. */
  modifier: boolean;
  /** Focus is on a control with its own keys (the header's buttons, a link): Enter and Space work natively there. */
  onOwnControl: boolean;
  /** Whether the current answer was already confirmed. */
  answered: boolean;
  optionCount: number;
  /** Looking back at a question already answered (read-only). */
  peeking: boolean;
  /** Whether there is an earlier answered question to look at. */
  canGoBack: boolean;
  /** The tutor's panel is open: its keys (Enter sends, Escape closes the panel) are its own. */
  tutorOpen: boolean;
}

/**
 * The review's keyboard: 1–5 select, Enter confirms and then continues, Escape leaves (answers are saved),
 * ← looks back at the questions already answered. While looking back, → or Enter moves forward again.
 * None of them while the tutor's panel is open.
 */
export function reviewKeyAction({ key, modifier, onOwnControl, answered, optionCount, peeking, canGoBack, tutorOpen }: ReviewKeyInput): ReviewKeyAction {
  if (modifier || tutorOpen) return null;
  if (key === 'Escape') return { type: 'leave' };
  // The arrows mean nothing to the header's buttons, so they work wherever the focus is.
  if (key === 'ArrowLeft') return canGoBack ? { type: 'back' } : null;
  if (peeking && key === 'ArrowRight') return { type: 'forward' };
  if (onOwnControl) return null;
  if (peeking) return key === 'Enter' ? { type: 'forward' } : null;
  const number = Number(key);
  if (!answered && Number.isInteger(number) && number >= 1 && number <= optionCount) return { type: 'select', index: number - 1 };
  if (key === 'Enter') return answered ? { type: 'continue' } : { type: 'confirm' };
  return null;
}
