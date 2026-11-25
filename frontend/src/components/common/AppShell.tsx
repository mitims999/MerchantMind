'use client';
import React, { useState } from 'react';
import { usePathname } from 'next/navigation';
import { Navbar } from './Navbar';
import { Sidebar } from './Sidebar';
import { DisclaimerBanner } from './DisclaimerBanner';
export function AppShell({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  if (pathname === '/customer') return <><header className="bg-white border-b p-5 font-bold">MerchantMind · Private customer record</header><main className="p-5 max-w-3xl w-full mx-auto">{children}</main></>;
  return <div className="flex h-dvh flex-col overflow-hidden"><a href="#main-content" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[60] focus:rounded-lg focus:bg-white focus:p-3 focus:text-emerald-800">Skip to content</a><Navbar sidebarOpen={open} onToggleSidebar={() => setOpen(value => !value)} /><div className="flex min-h-0 flex-1"><Sidebar isOpen={open} onClose={() => setOpen(false)} /><main id="main-content" tabIndex={-1} className="min-w-0 flex-1 overflow-y-auto focus:outline-none"><div className="mx-auto w-full max-w-[1440px] space-y-6 p-4 sm:p-6 lg:p-8"><DisclaimerBanner />{children}</div></main></div></div>;
}
