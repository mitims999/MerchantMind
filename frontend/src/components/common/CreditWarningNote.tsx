'use client';
import React, { useEffect, useState } from 'react';
import { get, CustomerInsight } from '@/lib/api/business';

type Lookup = { customerId: string; warning: CustomerInsight['warning']; trusted: boolean };

/** Advisory, never blocking: shows one line when the customer's own record suggests care. */
export function CreditWarningNote({ customerId, enabled }: { customerId: string; enabled: boolean }) {
  const [lookup, setLookup] = useState<Lookup | null>(null);
  useEffect(() => {
    if (!enabled || !customerId) return;
    let live = true;
    // A failed lookup must never get in the way of recording a sale, so errors are ignored.
    get<CustomerInsight>(`/insights/customers/${customerId}`)
      .then((result) => { if (live) setLookup({ customerId, warning: result.warning ?? null, trusted: false }); })
      .catch(() => undefined);
    return () => { live = false; };
  }, [customerId, enabled]);
  // Derived, not stored: an answer about a previously selected customer is never shown.
  const current = enabled && lookup?.customerId === customerId ? lookup : null;
  if (!current?.warning || current.trusted) return null;
  return (
    <div role="note" className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 space-y-1">
      <p><span aria-hidden="true">! </span>{current.warning.message_hi}</p>
      <p>{current.warning.message_en}</p>
      <label className="flex items-center gap-2">
        <input type="checkbox" checked={false} onChange={() => setLookup({ ...current, trusted: true })} />
        I know this customer well — don&apos;t show this again for this sale
      </label>
    </div>
  );
}
