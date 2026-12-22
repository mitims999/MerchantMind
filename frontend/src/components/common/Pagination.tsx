'use client';

import React from 'react';
import { Button } from '@/components/ui/Button';

interface PaginationProps {
  offset: number;
  count: number;
  total: number;
  pageSize: number;
  busy: boolean;
  label: string;
  onPageChange: (offset: number) => void;
}

export function Pagination({ offset, count, total, pageSize, busy, label, onPageChange }: PaginationProps) {
  return <nav aria-label={`${label} pages`} className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
    <p aria-live="polite" className="text-sm text-slate-600">{total === 0 ? `0 ${label.toLowerCase()}` : `Showing ${offset + 1}–${offset + count} of ${total} ${label.toLowerCase()}`}</p>
    <div className="flex gap-2">
      <Button type="button" variant="outline" disabled={busy || offset === 0} onClick={() => onPageChange(Math.max(0, offset - pageSize))}>Previous</Button>
      <Button type="button" variant="outline" disabled={busy || offset + pageSize >= total} onClick={() => onPageChange(offset + pageSize)}>Next</Button>
    </div>
  </nav>;
}
