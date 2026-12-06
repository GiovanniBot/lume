/** The longest passage "Perguntar ao tutor" puts in the composer (the learner can still edit it). */
export const ASK_PASSAGE_MAX = 300;

/**
 * "Perguntar ao tutor" on a selected passage: `Não entendi este trecho: "…"`, the passage on one line and cut near
 * `ASK_PASSAGE_MAX` characters (code points, never splitting one), for the tutor's composer.
 */
export function askAboutPassage(quote: string): string {
  const points = Array.from(quote.replace(/\s+/g, ' ').trim());
  const passage = points.length > ASK_PASSAGE_MAX ? `${points.slice(0, ASK_PASSAGE_MAX - 1).join('').trimEnd()}…` : points.join('');
  return `Não entendi este trecho: "${passage}"`;
}
