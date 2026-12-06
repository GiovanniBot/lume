/**
 * Looking back at questions already answered in this review. `peek` is an index into the session's history of
 * answered questions, or `null` for the live question on screen. Read-only: nothing here touches the answers.
 */
export type Peek = number | null;

/** Whether there is an earlier answered question to look at. */
export function canPeekBack(peek: Peek, historyLength: number): boolean {
  return peek === null ? historyLength > 0 : peek > 0;
}

/** One question back: from the live question to the last answered one, then further back; stays put at the first. */
export function peekBack(peek: Peek, historyLength: number): Peek {
  if (peek === null) return historyLength > 0 ? historyLength - 1 : null;
  return Math.max(peek - 1, 0);
}

/** One question forward: the next answered one, and after the last, back to the live question. */
export function peekForward(peek: Peek, historyLength: number): Peek {
  if (peek === null) return null;
  return peek < historyLength - 1 ? peek + 1 : null;
}
