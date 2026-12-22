import React from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/Button';
export function ReportState({ label, loading, error, retry }: { label: string; loading: boolean; error: string; retry: () => void }) {
  if (loading) return <p role="status" className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-600">Loading {label}...</p>;
  if (!error) return null;
  return <div className="space-y-3 rounded-xl border border-amber-300 bg-amber-50 p-4"><p role="alert" className="text-sm text-amber-950">{label}: {error}</p><div className="flex flex-wrap items-center gap-4"><Button variant="outline" onClick={retry} aria-label={`Retry ${label}`}>Try again</Button><Link href="/account" className="text-sm text-emerald-800 underline">Check sign-in</Link></div></div>;
}
