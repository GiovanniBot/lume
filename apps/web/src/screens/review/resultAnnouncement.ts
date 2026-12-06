/** What screen readers hear after "Confirmar": the result, and the right answer when it was missed. */
export function resultAnnouncement({ right, correctText }: { right: boolean; correctText: string }): string {
  if (right) return 'Isso mesmo!';
  return `Quase. A certa é: ${correctText.trim().replace(/[.!?]$/, '')}.`;
}
