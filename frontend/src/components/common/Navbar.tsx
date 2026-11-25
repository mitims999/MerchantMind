'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { liveMerchantMindApi } from '@/lib/api/live';
import { getApiMode, setApiMode, subscribeApiMode, merchantmindApi } from '@/lib/api/client';
import { Button } from '@/components/ui/Button';
import { Store, RefreshCw, Radio, Clock, Menu } from 'lucide-react';
import { MerchantSession } from '@/lib/generated/types';

interface NavbarProps {
  onToggleSidebar?: () => void;
  sidebarOpen?: boolean;
}

export function Navbar({ onToggleSidebar, sidebarOpen }: NavbarProps) {
  // null until the stored mode is read on the client, so nothing flashes the wrong mode
  const [storedMode, setMode] = useState<'mock' | 'live' | null>(null);
  const mode = storedMode ?? 'live';
  const [session, setSession] = useState<MerchantSession | null>(null);
  const [isResetting, setIsResetting] = useState(false);

  useEffect(() => {
    setMode(getApiMode());
    return subscribeApiMode((newMode) => setMode(newMode));
  }, []);

  useEffect(() => {
    setSession(null);
    merchantmindApi.getSession().then(setSession).catch(() => {});
  }, [mode]);

  const handleToggleMode = () => {
    const nextMode = mode === 'mock' ? 'live' : 'mock';
    setApiMode(nextMode);
    window.location.reload();
  };

  const handleResetData = async () => {
    setIsResetting(true);
    merchantmindApi.resetState?.();
    setTimeout(() => {
      setIsResetting(false);
      window.location.reload();
    }, 400);
  };

  return (
    <>
    {storedMode === 'mock' && (
      <div role="status" className="bg-rose-600 text-white text-xs font-semibold text-center px-4 py-1.5">
        Demo workspace · Sample records only. Choose Shop data to use your shop&apos;s saved records.
      </div>
    )}
    <header className="sticky top-0 z-40 bg-white border-b border-slate-200">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 min-h-16">
        <div className="flex items-center gap-3">
          <button
            onClick={onToggleSidebar}
            className="md:hidden p-2 rounded-lg text-slate-500 hover:bg-slate-100 transition-colors"
            aria-label="Toggle navigation"
            aria-expanded={sidebarOpen}
            aria-controls="shop-navigation"
          >
            <Menu className="w-5 h-5" />
          </button>

          <Link href="/dashboard" aria-label="MerchantMind overview" className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-500 flex items-center justify-center text-white shadow-sm font-bold text-lg">
              M
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-slate-900 tracking-tight">MerchantMind</span>
              </div>
              <p className="text-xs text-slate-500 hidden sm:block">Your shop, in one place</p>
            </div>
          </Link>
        </div>

        <div className="flex items-center gap-2 sm:gap-4">
          {mode === 'live' && !session && <Link href="/account" className="text-sm underline">Sign in</Link>}
          {mode === 'live' && session && <button className="text-sm underline" onClick={async () => {
            await liveMerchantMindApi.logout();
            window.location.assign(session.demo_mode ? '/connect' : '/account');
          }}>Sign out</button>}
          {session && (
            <div className="hidden lg:flex items-center gap-2.5 bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5">
              <Store className="w-4 h-4 text-emerald-600" />
              <div className="text-xs">
                <span className="font-semibold text-slate-800">{session.merchant_name}</span>
              </div>
              <div className="w-px h-3.5 bg-slate-200 mx-1" />
              <div className="flex items-center gap-1 text-[11px] text-slate-500">
                <Clock className="w-3 h-3 text-slate-400" />
                <span>{session.timezone}</span>
              </div>
            </div>
          )}

          {/* API Mode Selector */}
          {process.env.NEXT_PUBLIC_DEMO_MODE !== 'false' && <div role="group" aria-label="Workspace data source" className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-lg border border-slate-200 text-sm font-medium">
            <button
              aria-pressed={mode === 'mock'}
              onClick={() => {
                if (mode !== 'mock') handleToggleMode();
              }}
              className={`px-2.5 py-1 rounded-md transition-all flex items-center gap-1.5 ${
                mode === 'mock'
                  ? 'bg-white text-emerald-700 shadow-xs font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Radio className={`w-3 h-3 ${mode === 'mock' ? 'text-emerald-500' : 'text-slate-400'}`} />
              Demo
            </button>
            <button
              aria-pressed={mode === 'live'}
              onClick={() => {
                if (mode !== 'live') handleToggleMode();
              }}
              className={`px-2.5 py-1 rounded-md transition-all flex items-center gap-1.5 ${
                mode === 'live'
                  ? 'bg-white text-blue-700 shadow-xs font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Radio className={`w-3 h-3 ${mode === 'live' ? 'text-blue-500' : 'text-slate-400'}`} />
              Shop data
            </button>
          </div>}

          {/* Reset Canonical Fixture */}
          {mode === 'mock' && <Button
            variant="outline"
            size="sm"
            onClick={handleResetData}
            isLoading={isResetting}
            title="Reset to canonical verification fixture"
            className="hidden sm:inline-flex text-xs"
          >
            <RefreshCw className="w-3.5 h-3.5 text-slate-500" />
            <span>Reset Demo</span>
          </Button>}
        </div>
      </div>
    </header>
    </>
  );
}
