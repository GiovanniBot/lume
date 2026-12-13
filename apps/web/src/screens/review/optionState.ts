export type OptionState = 'idle' | 'selected' | 'chosenRight' | 'chosenWrong' | 'revealed' | 'dimmed';

/**
 * How an option looks: before confirming only the selection shows; after, right/wrong and the correct one. After
 * "Não sei" (`chosen` is `DONT_KNOW`, matching no option) only the correct one is revealed.
 */
export function optionState(index: number, selected: number | null, chosen: number | null, correctIndex: number): OptionState {
  if (chosen === null) return index === selected ? 'selected' : 'idle';
  if (index === chosen) return index === correctIndex ? 'chosenRight' : 'chosenWrong';
  return index === correctIndex ? 'revealed' : 'dimmed';
}
