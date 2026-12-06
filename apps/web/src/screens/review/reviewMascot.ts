import type { MascotState } from '../../components/mascot/mascotStates';

export interface ReviewMascotInput {
  /** The live question's position in the queue. */
  position: number;
  /** An option is picked but not confirmed. */
  selected: boolean;
  /** `null` before "Confirmar"; then whether the answer was right. */
  right: boolean | null;
  /** Saving an answer is taking a moment. */
  saving: boolean;
  /** Saving failed (the answer stays on screen, the retry UX is the notice). */
  saveFailed: number;
  /** The learner came back to the tab after a long while: the count of such returns, `null` once they act. */
  returned: number | null;
  /** Looking back at an answered question: whether that answer was right. */
  peek: boolean | null;
}

export interface ReviewMascot {
  state: MascotState;
  /** The event a one-shot belongs to: replays only when this changes. */
  eventKey: string;
  /** Looking back shows the old reaction still. */
  still: boolean;
}

/**
 * The mascot beside the question, by priority: a save that failed ("sem-rede"), a return after a long while
 * ("retorno", once, until the learner acts), a save still pending ("pensando"), the confirmed result ("acerto"
 * or "revisar"), choosing ("focado"), and a new question ("curioso"). Looking back shows that answer's reaction, still.
 */
export function reviewMascot(input: ReviewMascotInput): ReviewMascot {
  const { position } = input;
  if (input.peek !== null) return { state: input.peek ? 'acerto' : 'revisar', eventKey: `peek-${position}`, still: true };
  if (input.saveFailed > 0) return { state: 'sem-rede', eventKey: `erro-${input.saveFailed}`, still: false };
  if (input.returned !== null) return { state: 'retorno', eventKey: `volta-${input.returned}`, still: false };
  if (input.right !== null) {
    if (input.saving) return { state: 'pensando', eventKey: `salvando-${position}`, still: false };
    return { state: input.right ? 'acerto' : 'revisar', eventKey: `resposta-${position}`, still: false };
  }
  if (input.selected) return { state: 'focado', eventKey: `pergunta-${position}`, still: false };
  return { state: 'curioso', eventKey: `pergunta-${position}`, still: false };
}

/** How long away from the tab, mid-review, counts as "coming back" (the mascot says "retorno" once). */
export const RETURN_AFTER_MS = 2 * 60 * 1000;
