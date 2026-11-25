'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { merchantmindApi } from '@/lib/api/client';
import { DashboardResponse } from '@/lib/generated/types';
import { formatPaiseToINR, formatDateKolkata, messageOf } from '@/lib/utils';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { IndianRupee, ReceiptText, TrendingUp, RefreshCw, Plus, ShoppingBag, Users, BookOpen, FileSpreadsheet, Sparkles, BarChart3 } from 'lucide-react';

const tasks = [
  { name: 'Record a sale', description: 'Save a paid or credit sale', href: '/sales', icon: ReceiptText },
  { name: 'Manage products', description: 'Update prices and stock', href: '/products', icon: ShoppingBag },
  { name: 'View customers', description: 'Contacts and purchase records', href: '/customers', icon: Users },
  { name: 'Credit ledger', description: 'Record and review repayments', href: '/ledger', icon: BookOpen },
];
const linkClass = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors';

export default function DashboardPage() {
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchDashboard = async () => {
    try {
      setIsLoading(true); setError(null);
      setData(await merchantmindApi.getDashboard());
    } catch (err) {
      setError(messageOf(err, 'We could not load your overview. Check your connection and try again.'));
    } finally { setIsLoading(false); }
  };
  useEffect(() => { void fetchDashboard(); }, []);

  return <div className="space-y-8">
    <header className="flex flex-wrap items-center justify-between gap-4">
      <div><p className="mb-1 text-sm font-medium text-emerald-700">Your shop at a glance</p><h1 className="text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">Business overview</h1><p className="mt-2 max-w-xl text-base text-slate-600">See your recorded collections and get on with your day.</p></div>
      <Link href="/sales" className={`${linkClass} bg-emerald-700 text-white shadow-sm hover:bg-emerald-800`}><Plus aria-hidden="true" className="h-4 w-4" />Record a sale</Link>
    </header>

    <section aria-labelledby="quick-actions-title">
      <h2 id="quick-actions-title" className="mb-3 text-sm font-semibold text-slate-600">Everyday tasks</h2>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">{tasks.map(task => {
        const Icon = task.icon;
        return <Link key={task.href} href={task.href} className="group flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition-colors hover:border-emerald-400 hover:bg-emerald-50/40"><span className="rounded-xl bg-emerald-50 p-3 text-emerald-700"><Icon aria-hidden="true" className="h-5 w-5" /></span><div className="min-w-0"><h3 className="text-sm font-semibold text-slate-900 group-hover:text-emerald-800">{task.name}</h3><p className="mt-1 text-sm leading-relaxed text-slate-500">{task.description}</p></div></Link>;
      })}</div>
    </section>

    {isLoading && <div role="status" className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-6 text-slate-600"><RefreshCw aria-hidden="true" className="h-5 w-5 animate-spin text-emerald-600" />Loading your recorded collections…</div>}
    {!isLoading && error && <div className="space-y-3"><Alert variant="error" title="Overview unavailable">{error}</Alert><div className="flex flex-wrap gap-3"><Button onClick={fetchDashboard} variant="outline">Try again</Button><Link href="/account" className={`${linkClass} text-emerald-800 hover:bg-emerald-50`}>Check your sign-in</Link></div></div>}

    {!isLoading && !error && data && <>
      <section aria-labelledby="collections-title" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2"><div><h2 id="collections-title" className="text-xl font-semibold tracking-tight text-slate-900">Recorded collections</h2><p className="mt-1 text-sm text-slate-500">All records returned by your workspace. These are transaction collections, not sales or profit totals.</p></div><button onClick={() => void fetchDashboard()} className="inline-flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm font-medium text-slate-600 hover:bg-slate-100"><RefreshCw aria-hidden="true" className="h-4 w-4" />Refresh</button></div>
        <div className="grid gap-4 lg:grid-cols-3">
          <article className="rounded-2xl border border-emerald-800 bg-emerald-900 p-5 text-white shadow-sm sm:p-6"><div className="flex items-center justify-between gap-2"><h3 className="text-sm font-medium text-emerald-100">Net collections</h3><IndianRupee aria-hidden="true" className="h-5 w-5 text-emerald-300" /></div><p data-testid="net-collections" className="mt-5 break-words text-3xl font-bold tracking-tight">{formatPaiseToINR(data.net_recorded_collections_paise)}</p><p className="mt-3 text-sm text-emerald-100">Successful, non-refunded payments</p></article>
          <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"><div className="flex items-center justify-between gap-2"><h3 className="text-sm font-medium text-slate-600">Successful payments</h3><ReceiptText aria-hidden="true" className="h-5 w-5 text-blue-600" /></div><p data-testid="successful-count" className="mt-5 text-3xl font-bold tracking-tight text-slate-950">{data.successful_count}</p><p className="mt-3 text-sm text-slate-500">Recorded in your transaction history</p></article>
          <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"><div className="flex items-center justify-between gap-2"><h3 className="text-sm font-medium text-slate-600">Average payment</h3><TrendingUp aria-hidden="true" className="h-5 w-5 text-violet-600" /></div><p data-testid="average-payment" className="mt-5 break-words text-3xl font-bold tracking-tight text-slate-950">{data.average_paise !== null ? formatPaiseToINR(data.average_paise) : '—'}</p><p className="mt-3 text-sm text-slate-500">Per successful payment, rounded to paise</p></article>
        </div>
        {data.warnings?.map((warning, index) => <Alert key={index} variant="warning" title="Record notice">{warning}</Alert>)}
        {data.successful_count === 0 && <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-6"><h3 className="font-semibold text-slate-900">Your collections overview starts here</h3><p className="mt-2 text-sm text-slate-600">No successful transactions are recorded yet. Import your transaction CSV to see collections here, or use the everyday tasks above to manage your shop.</p><Link href="/transactions" className={`${linkClass} mt-3 bg-slate-100 text-slate-800 hover:bg-slate-200`}><FileSpreadsheet className="h-4 w-4" />Import transactions</Link></div>}
      </section>

      <div className="grid items-start gap-6 xl:grid-cols-3">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 xl:col-span-2" aria-labelledby="status-title"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 id="status-title" className="text-lg font-semibold text-slate-900">Payment status</h2><p className="mt-1 text-sm text-slate-500">Pending, failed and refunded records are excluded from net collections.</p></div></div>
          <dl className="mt-6 grid grid-cols-3 gap-2 sm:gap-4">{[
            { label: 'Pending', count: data.pending_count, style: 'bg-amber-50 text-amber-900' },
            { label: 'Failed', count: data.failed_count, style: 'bg-rose-50 text-rose-900' },
            { label: 'Refunded', count: data.refunded_count, style: 'bg-slate-100 text-slate-700' },
          ].map(status => <div key={status.label} className={`rounded-xl p-3 sm:p-4 ${status.style}`}><dt className="text-sm font-medium">{status.label}</dt><dd className="mt-2 text-2xl font-bold">{status.count}</dd></div>)}</dl>
          <Link href="/transactions" className={`${linkClass} mt-5 border border-slate-200 text-slate-700 hover:bg-slate-50`}>Review transactions</Link>
        </section>
        <section aria-labelledby="explore-title" className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"><h2 id="explore-title" className="text-lg font-semibold text-slate-900">Plan your next step</h2><div className="mt-4 space-y-2">{[
          { href: '/analytics', title: 'Understand your trends', text: 'Explore collections and forecasts', icon: BarChart3 },
          { href: '/insights', title: 'Know your customers', text: 'Review groups and buying patterns', icon: Users },
          { href: '/reports', title: 'Read your summary', text: 'Open reports and daily briefings', icon: FileSpreadsheet },
        ].map(item => { const Icon = item.icon; return <Link key={item.href} href={item.href} className="flex items-start gap-3 rounded-xl p-3 hover:bg-slate-50"><Icon aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" /><div><h3 className="text-sm font-semibold text-slate-800">{item.title}</h3><p className="mt-1 text-sm text-slate-500">{item.text}</p></div></Link>; })}</div></section>
      </div>

      <section aria-labelledby="campaign-title" className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"><div className="flex flex-wrap items-start justify-between gap-4"><div><p className="mb-2 flex items-center gap-2 text-sm font-medium text-emerald-700"><Sparkles aria-hidden="true" className="h-4 w-4" />Campaign workspace · Simulated rewards</p><h2 id="campaign-title" className="text-lg font-semibold text-slate-900">{data.active_campaign ? data.active_campaign.name : 'Ready when you want to run a campaign'}</h2><p className="mt-2 text-sm text-slate-600">{data.active_campaign ? `Started ${formatDateKolkata(data.active_campaign.starts_at)}. Rewards shown here are simulated.` : 'Review suggestions and approve a campaign when it fits your shop.'}</p></div><Link href="/campaigns" className={`${linkClass} border border-slate-200 text-slate-700 hover:bg-slate-50`}>{data.active_campaign ? 'Manage campaign' : 'Explore campaigns'}</Link></div>
        {data.active_campaign && <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-slate-100 pt-5 sm:grid-cols-4">{[
          ['Reward per win', formatPaiseToINR(data.active_campaign.reward_cost_paise)],
          ['Budget limit', formatPaiseToINR(data.active_campaign.budget_cap_paise)],
          ['Simulated rewards issued', data.active_campaign.rewards_issued_count],
          ['Simulated budget spent', formatPaiseToINR(data.active_campaign.spent_budget_paise)],
        ].map(([label, value]) => <div key={label}><dt className="text-sm text-slate-500">{label}</dt><dd className="mt-2 text-lg font-semibold text-slate-900">{value}</dd></div>)}</dl>}
      </section>
    </>}
  </div>;
}
