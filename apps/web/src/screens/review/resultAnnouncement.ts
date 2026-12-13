/** What screen readers hear after "Confirmar" or "Não sei": the result, and the right answer when it was missed. */
export function resultAnnouncement({ right, dontKnow = false, correctText }: { right: boolean; dontKnow?: boolean; correctText: string }): string {
  if (right) return 'Isso mesmo!';
  const correct = correctText.trim().replace(/[.!?]$/, '');
  return dontKnow ? `Tudo bem, essa é para aprender. A certa é: ${correct}.` : `Quase. A certa é: ${correct}.`;
}
