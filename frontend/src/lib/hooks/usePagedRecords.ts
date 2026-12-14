'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { get } from '@/lib/api/business';
import { messageOf } from '@/lib/utils';

const PAGE_SIZE = 20;
interface RecordsPage<T> { items: T[]; total: number }

/** Keep list failures separate from mutations so a successful save is never reported as failed. */
export function usePagedRecords<T>(path: string) {
  const [rows, setRows] = useState<T[]>([]);
  const [total, setTotal] = useState(0);
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const request = useRef(0);

  const fetchPage = useCallback((start: number) => {
    const id = ++request.current;
    return get<RecordsPage<T>>(`${path}?limit=${PAGE_SIZE}&offset=${start}`)
      .then(result => {
        if (id !== request.current) return;
        setRows(result.items); setTotal(result.total); setOffset(start); setError('');
      })
      .catch(failure => {
        if (id === request.current) setError(messageOf(failure, 'Could not load your records. Please try again.'));
      })
      .finally(() => {
        if (id === request.current) setLoading(false);
      });
  }, [path]);

  const load = useCallback(async (start = 0) => {
    setLoading(true); setError('');
    await fetchPage(start);
  }, [fetchPage]);
  const cancelPending = useCallback(() => { request.current++; }, []);

  useEffect(() => {
    void fetchPage(0);
    return cancelPending;
  }, [fetchPage, cancelPending]);

  return { rows, total, offset, loading, error, load, pageSize: PAGE_SIZE };
}
