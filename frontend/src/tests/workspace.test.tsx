import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import DashboardPage from '../app/dashboard/page';
import { Sidebar } from '../components/common/Sidebar';
import { merchantmindApi } from '../lib/api/client';

vi.mock('next/navigation', () => ({ usePathname: () => '/campaigns/simulate' }));
vi.mock('../lib/api/client', () => ({ merchantmindApi: { getDashboard: vi.fn() } }));
afterEach(() => { cleanup(); vi.clearAllMocks(); });
const records = {
  net_recorded_collections_paise: 234500, successful_count: 2, pending_count: 3,
  failed_count: 1, refunded_count: 4, average_paise: 117250, active_campaign: null, warnings: [],
};

describe('business overview', () => {
  it('shows returned records without the old fixed shop summary or audit figures', async () => {
    vi.mocked(merchantmindApi.getDashboard).mockResolvedValue(records);
    render(<DashboardPage />);
    expect(await screen.findByTestId('net-collections')).toHaveTextContent('₹2,345.00');
    expect(screen.getByTestId('average-payment')).toHaveTextContent('₹1,172.50');
    expect(screen.getByTestId('successful-count')).toHaveTextContent('2');
    expect(screen.queryByText(/Gupta Kirana|8,500|Canonical Verification/)).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Review transactions' })).toHaveAttribute('href', '/transactions');
  });
  it('keeps everyday tasks available when loading records fails and supports retry', async () => {
    vi.mocked(merchantmindApi.getDashboard).mockRejectedValueOnce(new Error('Connection unavailable')).mockResolvedValueOnce(records);
    render(<DashboardPage />);
    expect(await screen.findByText('Connection unavailable')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Manage products/ })).toHaveAttribute('href', '/products');
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByTestId('net-collections')).toHaveTextContent('₹2,345.00');
  });
  it('offers an import path and no invented average for an empty workspace', async () => {
    vi.mocked(merchantmindApi.getDashboard).mockResolvedValue({ ...records, successful_count: 0, net_recorded_collections_paise: 0, average_paise: null });
    render(<DashboardPage />);
    expect(await screen.findByRole('link', { name: 'Import transactions' })).toHaveAttribute('href', '/transactions');
    expect(screen.getByTestId('average-payment')).toHaveTextContent('—');
  });
});

describe('workspace navigation', () => {
  it('marks only the simulator active on its nested campaign route', () => {
    render(<Sidebar />);
    expect(screen.getByRole('link', { name: 'Payment simulator' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Campaigns' })).not.toHaveAttribute('aria-current');
  });
  it('filters pages and restores the menu when search is cleared', () => {
    render(<Sidebar />);
    fireEvent.change(screen.getByRole('textbox', { name: 'Find a page' }), { target: { value: 'credit' } });
    expect(screen.getByRole('link', { name: 'Credit ledger' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Overview' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Clear page search' }));
    expect(screen.getByRole('link', { name: 'Overview' })).toBeInTheDocument();
  });
});
