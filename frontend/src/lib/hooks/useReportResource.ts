'use client';
import { useCallback, useEffect, useState } from 'react';
import { messageOf } from '@/lib/utils';

/** Independent report requests: retries clear stale data; obsolete requests cannot overwrite a newer view. */
export function useReportResource<T>(load: () => Promise<T>) {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<{ load: typeof load; data: T | null; loading: boolean; error: string }>(() => ({ load, data: null, loading: true, error: '' }));
  useEffect(() => {
    let active = true;
    void Promise.resolve().then(async () => {
      if (!active) return;
      setState({ load, data: null, loading: true, error: '' });
      try {
        const data = await load();
        if (active) setState({ load, data, loading: false, error: '' });
      } catch (error) {
        if (active) setState({ load, data: null, loading: false, error: messageOf(error, 'Could not load this report. Please try again.') });
      }
    });
    return () => { active = false; };
  }, [load, attempt]);
  const retry = useCallback(() => {
    setState({ load, data: null, loading: true, error: '' });
    setAttempt(value => value + 1);
  }, [load]);
  return { ...(state.load === load ? state : { data: null, loading: true, error: '' }), retry };
}
