import { useCallback, useEffect, useMemo } from 'react';
import { useSession } from '../data/storeContext';
import { useStudyData } from '../data/studyDataContext';
import { evolution, evolutionInput, type Evolution, type EvolutionInput, type Stage } from './evolution';
import { markStageCelebrated, recordStage, useEvolutionRecord } from './evolutionStore';

export interface EvolutionState {
  /** `null` while the data loads. */
  evolution: Evolution | null;
  /** A stage reached and not celebrated yet on this device. */
  celebrate: Stage | null;
  /** Marks it celebrated, for good. */
  dismiss: () => void;
}

/** The learner's evolution from some counts, remembering on the device the highest stage reached. */
export function useEvolution(input: EvolutionInput | null): EvolutionState {
  const session = useSession();
  const userId = session.status === 'signedIn' ? session.user.id : null;
  const record = useEvolutionRecord(userId);
  const evo = useMemo(() => (input ? evolution(input, record.highest) : null), [input, record.highest]);
  const level = evo?.level ?? 0;

  useEffect(() => {
    if (userId && level > 0) recordStage(userId, level);
  }, [userId, level]);

  const dismiss = useCallback(() => {
    if (userId && level > 0) markStageCelebrated(userId, level);
  }, [userId, level]);

  const celebrate = evo && userId && level > record.celebrated ? evo.current : null;
  return { evolution: evo, celebrate, dismiss };
}

/** The evolution from the study data the tabs share (Hoje, Perfil, the sidebar). */
export function useLearnerEvolution(): EvolutionState {
  const data = useStudyData();
  const ready = data.status === 'ready' ? data.data : null;
  const input = useMemo(() => (ready ? evolutionInput(ready) : null), [ready]);
  return useEvolution(input);
}
