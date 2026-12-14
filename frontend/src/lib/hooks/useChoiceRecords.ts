'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { get } from '@/lib/api/business';
import { messageOf } from '@/lib/utils';

export function useChoiceRecords<T extends { id: string }>(path: string) {
  const [rows, setRows] = useState<T[]>([]);
  const [total, setTotal] = useState(0);
  const [offset, setOffset] = useState(0);
  const [more, setMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const created = useRef(new Map<string, T>());
  const generation = useRef(0);
  const fetchPage = useCallback((start: number) => {
    const ticket = ++generation.current;
    return get<{ items: T[]; total: number }>(`${path}?limit=100&offset=${start}`).then(page => {
      if (generation.current !== ticket) return;
      setRows(previous => [...new Map([...(start ? previous : []), ...created.current.values(), ...page.items].map(row => [row.id, row])).values()]);
      setTotal(previous => Math.max(previous, page.total));
      setOffset(start); setMore(start + 100 < page.total); setError('');
    }).catch(failure => { if (generation.current === ticket) setError(messageOf(failure, 'Could not load these records.')); })
      .finally(() => { if (generation.current === ticket) setLoading(false); });
  }, [path]);
  const cancelPending = useCallback(() => { generation.current++; }, []);
  useEffect(() => { void fetchPage(0); return cancelPending; }, [fetchPage, cancelPending]);
  const load = (start: number) => { setLoading(true); setError(''); void fetchPage(start); };
  const remember = (row: T) => {
    created.current.set(row.id, row);
    setRows(previous => [...new Map([...previous, row].map(item => [item.id, item])).values()]);
    setTotal(previous => previous + 1);
  };
  return { rows, total, more, loading, error, remember, next: () => load(offset + 100), retry: () => load(offset) };
}
