/** What screen readers hear after "Confirmar": the result, the right answer when it was missed, and the repeat. */
export function resultAnnouncement({ right, correctText, comesBack }: { right: boolean; correctText: string; comesBack: boolean }): string {
  if (right) return 'Isso mesmo!';
  const answer = `Quase. A certa é: ${correctText.trim().replace(/[.!?]$/, '')}.`;
  return comesBack ? `${answer} Ela volta no fim da revisão.` : answer;
}
