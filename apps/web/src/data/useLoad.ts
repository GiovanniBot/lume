import { useCallback, useEffect, useRef, useState } from 'react';

export type LoadState<T> = { status: 'loading' } | { status: 'error'; error: Error } | { status: 'ready'; data: T };

export interface Loaded<T> {
  /** Shows the loading state and runs the read again. */
  reload: () => void;
  /** Runs the read again in the background, keeping what is on screen; a failure keeps it too. */
  refresh: () => void;
  /** Changes the loaded data in place (e.g. a row that arrived live). */
  update: (change: (data: T) => T) => void;
}

/**
 * Runs an async read when the component mounts (and when `load` changes) and tracks its state.
 * `load` should be memoised with useCallback.
 */
export function useLoad<T>(load: () => Promise<T>): LoadState<T> & Loaded<T> {
  const [state, setState] = useState<LoadState<T>>({ status: 'loading' });
  const [version, setVersion] = useState(0);
  // Only the newest read may land: an older one finishing late must not overwrite it.
  const latest = useRef(0);

  useEffect(() => {
    const run = ++latest.current;
    load().then(
      (data) => run === latest.current && setState({ status: 'ready', data }),
      (error: unknown) =>
        run === latest.current && setState({ status: 'error', error: error instanceof Error ? error : new Error(String(error)) }),
    );
    return () => {
      latest.current += 1;
    };
  }, [load, version]);

  const reload = useCallback(() => {
    setState({ status: 'loading' });
    setVersion((value) => value + 1);
  }, []);

  const refresh = useCallback(() => {
    const run = ++latest.current;
    load().then(
      (data) => run === latest.current && setState({ status: 'ready', data }),
      () => {},
    );
  }, [load]);

  const update = useCallback((change: (data: T) => T) => {
    setState((current) => (current.status === 'ready' ? { status: 'ready', data: change(current.data) } : current));
  }, []);

  return { ...state, reload, refresh, update };
}
