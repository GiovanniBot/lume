import { useState } from 'react';
import { UserFacingError } from '../data/DataStore';

/** Runs a form action, tracking "busy" and a learner-friendly error message. */
export function useSubmit() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(action: () => Promise<void>): Promise<boolean> {
    setBusy(true);
    setError(null);
    try {
      await action();
      return true;
    } catch (caught) {
      setError(caught instanceof UserFacingError ? caught.message : 'Algo deu errado. Tente de novo.');
      return false;
    } finally {
      setBusy(false);
    }
  }

  return { busy, error, run };
}
