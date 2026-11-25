'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import { LayoutDashboard, ShoppingBag, Users, ReceiptText, BookOpen, Tag, Gift, ChartNoAxesCombined, HeartHandshake, Sparkles, FileSpreadsheet, Settings, FlaskConical, Search, X, Store } from 'lucide-react';

const groups = [
  { name: 'Your shop', items: [
    { name: 'Overview', href: '/dashboard', icon: LayoutDashboard },
    { name: 'Sales', href: '/sales', icon: ReceiptText },
    { name: 'Credit ledger', href: '/ledger', icon: BookOpen },
    { name: 'Products & stock', href: '/products', icon: ShoppingBag },
    { name: 'Customers', href: '/customers', icon: Users },
  ] },
  { name: 'Grow your business', items: [
    { name: 'Customer insights', href: '/insights', icon: Users },
    { name: 'Offers', href: '/offers', icon: Tag },
    { name: 'Loyalty', href: '/loyalty', icon: Gift },
    { name: 'Follow-ups', href: '/retention', icon: HeartHandshake },
    { name: 'Campaigns', href: '/campaigns', icon: Sparkles },
  ] },
  { name: 'Reports & tools', items: [
    { name: 'Analytics & forecast', href: '/analytics', icon: ChartNoAxesCombined },
    { name: 'Transactions & import', href: '/transactions', icon: FileSpreadsheet },
    { name: 'Reports & summary', href: '/reports', icon: FileSpreadsheet },
    { name: 'Payment simulator', href: '/campaigns/simulate', icon: FlaskConical },
    { name: 'Settings', href: '/settings', icon: Settings },
  ] },
];

export function Sidebar({ isOpen, onClose }: { isOpen?: boolean; onClose?: () => void }) {
  const pathname = usePathname();
  const [query, setQuery] = useState('');
  const panel = useRef<HTMLElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  const visibleGroups = groups.map(group => ({ ...group, items: group.items.filter(item =>
    (process.env.NEXT_PUBLIC_DEMO_MODE !== 'false' || item.href !== '/campaigns/simulate') &&
    `${group.name} ${item.name}`.toLowerCase().includes(query.trim().toLowerCase())) })).filter(group => group.items.length);

  useEffect(() => {
    if (!isOpen) return;
    const previous = document.activeElement as HTMLElement | null;
    const focusable = () => Array.from(panel.current?.querySelectorAll<HTMLElement>('a[href], button, input') ?? []).filter(element => element.getClientRects().length > 0);
    focusable()[0]?.focus();
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close.current?.();
      if (event.key !== 'Tab' || window.matchMedia('(min-width: 768px)').matches) return;
      const elements = focusable();
      const first = elements[0]; const last = elements[elements.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    };
    document.addEventListener('keydown', handleKey);
    return () => { document.removeEventListener('keydown', handleKey); previous?.focus(); };
  }, [isOpen]);

  return <>
    {isOpen && <button aria-label="Close navigation overlay" onClick={onClose} tabIndex={-1} className="fixed inset-0 z-40 bg-slate-950/50 backdrop-blur-sm md:hidden" />}
    <aside ref={panel} id="shop-navigation" aria-label="Shop navigation" className={cn(
      'fixed inset-y-0 left-0 z-50 flex w-64 shrink-0 flex-col border-r border-slate-800 bg-slate-950 text-slate-100 transition-transform duration-200 md:static md:translate-x-0',
      isOpen ? 'translate-x-0' : '-translate-x-full max-md:invisible'
    )}>
      <div className="flex items-center justify-between border-b border-white/10 p-5">
        <div className="flex items-center gap-3"><span className="rounded-xl bg-emerald-500/15 p-2 text-emerald-400"><Store className="h-5 w-5" /></span><div><p className="text-sm font-semibold">Your workspace</p><p className="mt-0.5 text-xs text-slate-400">Your everyday tools</p></div></div>
        <button onClick={onClose} aria-label="Close navigation" className="rounded-lg p-2 text-slate-300 hover:bg-slate-800 md:hidden"><X className="h-5 w-5" /></button>
      </div>
      <div className="px-4 pt-4"><label className="flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-3 text-slate-400"><Search aria-hidden="true" className="h-4 w-4 shrink-0" /><input aria-label="Find a page" placeholder="Find a page…" value={query} onChange={event => setQuery(event.target.value)} className="min-w-0 w-full bg-transparent py-2.5 text-sm text-white placeholder:text-slate-400 focus:outline-none" />{query && <button aria-label="Clear page search" onClick={() => setQuery('')}><X className="h-4 w-4" /></button>}</label></div>
      <nav className="flex-1 space-y-6 overflow-y-auto p-3 pb-6">
        {visibleGroups.map(group => <section key={group.name} aria-label={group.name}>
          <h2 className="px-3 pb-2 pt-2 text-xs font-semibold uppercase tracking-wider text-slate-400">{group.name}</h2>
          <div className="space-y-1">{group.items.map(item => {
            const active = pathname === item.href || (item.href !== '/campaigns' && pathname.startsWith(`${item.href}/`));
            const Icon = item.icon;
            return <Link key={item.href} href={item.href} onClick={() => { setQuery(''); onClose?.(); }} aria-current={active ? 'page' : undefined} className={cn('flex min-h-11 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors', active ? 'bg-emerald-500/15 text-emerald-300 ring-1 ring-inset ring-emerald-400/25' : 'text-slate-300 hover:bg-slate-800 hover:text-white')}><Icon aria-hidden="true" className="h-[18px] w-[18px] shrink-0" />{item.name}</Link>;
          })}</div>
        </section>)}
        {!visibleGroups.length && <p role="status" className="px-3 py-6 text-sm text-slate-400">No matching pages. Try “sales” or “customers”.</p>}
      </nav>
      <div className="border-t border-white/10 px-6 py-4 text-xs text-slate-400">Made for your everyday business.<span className="mt-1 block text-slate-500">Amounts in INR · Asia/Kolkata</span></div>
    </aside>
  </>;
}
