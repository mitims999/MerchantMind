'use client';
import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { post, paise, CustomerView, ProductView } from '@/lib/api/business';
import { buttonClass, Field, inputClass } from './BusinessUI';
import { Button } from '@/components/ui/Button';

function CreatePanel({ title, busy, error, onSave, onCancel, children }: {
  title: string; busy: boolean; error: string; onSave: () => void; onCancel: () => void; children: React.ReactNode;
}) {
  return <div role="group" aria-label={title} className="rounded-2xl border border-amber-200 bg-amber-50/60 p-4 space-y-4 sm:p-5" onKeyDown={event => {
    if (event.key === 'Escape' && !busy) { event.preventDefault(); event.stopPropagation(); onCancel(); }
    if (event.key === 'Enter' && event.target instanceof HTMLInputElement) { event.preventDefault(); event.stopPropagation(); if (!busy) onSave(); }
  }}>
    <div className="flex items-center justify-between gap-3"><h3 className="font-semibold text-slate-900">{title}</h3><button type="button" disabled={busy} className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-slate-600 hover:bg-white" aria-label={`Close ${title.toLowerCase()}`} onClick={onCancel}><X size={18} /></button></div>
    <fieldset disabled={busy} className="space-y-4">{children}</fieldset>
    {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
    <div className="flex flex-wrap gap-3"><button type="button" className={buttonClass} disabled={busy} onClick={onSave}>{busy ? 'Saving...' : title.includes('customer') ? 'Save and select customer' : 'Save and add to basket'}</button><Button type="button" variant="ghost" disabled={busy} onClick={onCancel}>Cancel</Button></div>
  </div>;
}

export function QuickCustomer({ onCreated, onCancel, initialName = '', initialEmail = '' }: { onCreated: (row: CustomerView) => void; onCancel: () => void; initialName?: string; initialEmail?: string }) {
  const [name, setName] = useState(initialName.slice(0, 120));
  const [email, setEmail] = useState(initialEmail);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const lock = useRef(false);
  const nameInput = useRef<HTMLInputElement>(null);
  const emailInput = useRef<HTMLInputElement>(null);
  useEffect(() => { nameInput.current?.focus(); }, []);
  async function save() {
    if (lock.current) return;
    if (!name.trim()) { setError('Enter a customer name.'); nameInput.current?.focus(); return; }
    if (emailInput.current && !emailInput.current.checkValidity()) { setError('Enter a valid email address, or leave it blank.'); emailInput.current.focus(); return; }
    lock.current = true; setBusy(true); setError('');
    try { onCreated(await post<CustomerView>('/customers', { name: name.trim(), email: email.trim() || null, request_marketing_consent: false })); }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'Could not save the customer.'); }
    finally { lock.current = false; setBusy(false); }
  }
  return <CreatePanel title="Add customer here" busy={busy} error={error} onSave={() => void save()} onCancel={onCancel}>
    <p className="text-sm text-slate-600">A name is enough. The customer will be selected for your current task.</p>
    <div className="grid gap-4 sm:grid-cols-2"><Field label="New customer name"><input ref={nameInput} className={inputClass} maxLength={120} autoComplete="off" value={name} onChange={event => setName(event.target.value)} /></Field><Field label="New customer email (optional)"><input ref={emailInput} className={inputClass} type="email" maxLength={254} value={email} onChange={event => setEmail(event.target.value)} /></Field></div>
    <p className="text-xs text-slate-500">Marketing permissions can be managed later on the Customers page.</p>
  </CreatePanel>;
}

export function QuickProduct({ onCreated, onCancel, initialName = '' }: { onCreated: (row: ProductView) => void; onCancel: () => void; initialName?: string }) {
  const [name, setName] = useState(initialName.slice(0, 120));
  const [price, setPrice] = useState('');
  const [sku, setSku] = useState('');
  const [cost, setCost] = useState('');
  const [stock, setStock] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const lock = useRef(false);
  const nameInput = useRef<HTMLInputElement>(null);
  useEffect(() => { nameInput.current?.focus(); }, []);
  async function save() {
    if (lock.current) return;
    if (!name.trim()) { setError('Enter a product name.'); nameInput.current?.focus(); return; }
    lock.current = true; setBusy(true); setError('');
    try {
      const selling = paise(price);
      if (selling <= 0) throw new Error('Selling price must be greater than zero.');
      const quantity = stock.trim() === '' ? null : Number(stock);
      if (quantity !== null && (!Number.isInteger(quantity) || quantity < 0 || quantity > 1000000)) throw new Error('Stock must be a whole number between 0 and 1,000,000.');
      const code = sku.trim() || `${name.trim().toUpperCase().replace(/[^A-Z0-9]+/g, '-').slice(0, 60) || 'ITEM'}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
      if (!/^[A-Za-z0-9_-]{1,100}$/.test(code)) throw new Error('Product code can contain letters, numbers, hyphens and underscores.');
      onCreated(await post<ProductView>('/products', { name: name.trim(), sku: code, selling_price_paise: selling, unit_cost_paise: cost.trim() === '' ? null : paise(cost), stock_quantity: quantity, active: true }));
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'Could not save the product.'); }
    finally { lock.current = false; setBusy(false); }
  }
  return <CreatePanel title="Add product here" busy={busy} error={error} onSave={() => void save()} onCancel={onCancel}>
    <p className="text-sm text-slate-600">Save the product and add it straight to this basket.</p>
    <div className="grid gap-4 sm:grid-cols-2"><Field label="New product name"><input ref={nameInput} className={inputClass} maxLength={120} value={name} onChange={event => setName(event.target.value)} /></Field><Field label="New product selling price (₹)"><input className={inputClass} inputMode="decimal" placeholder="0.00" value={price} onChange={event => setPrice(event.target.value)} /></Field></div>
    <details className="rounded-xl border border-amber-200 p-3"><summary className="min-h-11 cursor-pointer py-2 text-sm font-medium">Cost, stock and product code (optional)</summary><div className="mt-3 grid gap-4 sm:grid-cols-2"><Field label="New product unit cost (₹)"><input className={inputClass} inputMode="decimal" value={cost} onChange={event => setCost(event.target.value)} /></Field><Field label="New product stock units"><input className={inputClass} type="number" min={0} max={1000000} value={stock} onChange={event => setStock(event.target.value)} /></Field><Field label="New product SKU"><input className={inputClass} placeholder="Generated if left blank" maxLength={100} value={sku} onChange={event => setSku(event.target.value)} /></Field></div><p className="mt-3 text-xs text-slate-500">Blank cost stays unknown; blank stock stays untracked.</p></details>
  </CreatePanel>;
}
