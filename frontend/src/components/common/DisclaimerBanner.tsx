import React from 'react';
import { Info } from 'lucide-react';

export function DisclaimerBanner() {
  return <div className="flex items-start gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm leading-relaxed text-slate-600"><Info aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" /><p>Record payments you receive outside MerchantMind. Campaign rewards and the payment simulator are simulations.</p></div>;
}
