export type OptionState = 'idle' | 'chosenRight' | 'chosenWrong' | 'revealed' | 'dimmed';

export function optionState(index: number, chosen: number | null, correctIndex: number): OptionState {
  if (chosen === null) return 'idle';
  if (index === chosen) return index === correctIndex ? 'chosenRight' : 'chosenWrong';
  return index === correctIndex ? 'revealed' : 'dimmed';
}
