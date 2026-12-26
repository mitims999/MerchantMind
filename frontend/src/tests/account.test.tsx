import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import AccountPage from '../app/account/page';
import { LocalInbox } from '../components/common/BusinessUI';
import ConnectPage from '../app/connect/page';
import { get, post } from '../lib/api/business';

const navigation = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => navigation }));
vi.mock('../lib/api/business', () => ({ get: vi.fn(), post: vi.fn() }));
const options = { registration_enabled: true, local_inbox_enabled: true, demo_enabled: true };
beforeEach(() => {
  navigation.push.mockClear(); navigation.replace.mockClear();
  vi.mocked(get).mockReset();
  vi.mocked(post).mockReset();
  vi.mocked(get).mockResolvedValue(options);
  window.history.replaceState(null, '', '/account');
});
afterEach(cleanup);

describe('merchant account onboarding', () => {
  it('opens the real dashboard only after the login request succeeds', async () => {
    vi.mocked(post).mockResolvedValue({});
    render(<AccountPage />);
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'merchant@example.com' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'test-password-only' } });
    fireEvent.submit(screen.getByLabelText('Password').closest('form')!);
    await waitFor(() => expect(navigation.replace).toHaveBeenCalledWith('/dashboard'));
    expect(post).toHaveBeenCalledWith('/auth/login', { email: 'merchant@example.com', password: 'test-password-only' });
  });
  it('explains verification and recovers when account options fail to load', async () => {
    vi.mocked(get).mockRejectedValueOnce(new Error('Offline')).mockResolvedValueOnce(options);
    render(<AccountPage />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Check that the backend is running');
    expect(screen.getByRole('button', { name: 'Explore sample data' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'New shop? Start here' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('button', { name: 'New shop? Start here' })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByText(/First time here/)).toHaveTextContent('verify your email');
  });

  it('guides a registration to local verification without claiming an account was created', async () => {
    vi.mocked(post).mockResolvedValue({ message: 'If registration is available for this email, verification instructions have been queued' });
    render(<AccountPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'New shop? Start here' }));
    fireEvent.change(screen.getByLabelText('Shop name'), { target: { value: 'Test shop' } });
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'merchant@example.com' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'test-password-only' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Use Local email preview below with the same email address');
    expect(post).toHaveBeenCalledWith('/auth/register', { email: 'merchant@example.com', password: 'test-password-only', merchant_name: 'Test shop' });
    expect(screen.queryByLabelText('Password')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Next: open your email link' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Continue to email preview' })).toHaveAttribute('href', '#email-preview');
    expect(screen.getByLabelText('Preview email address')).toHaveValue('merchant@example.com');
    expect(screen.getByRole('status')).toHaveTextContent('If registration is available');
  });

  it('shows field validation feedback without submitting an incomplete form', async () => {
    render(<AccountPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'New shop? Start here' }));
    fireEvent.invalid(screen.getByLabelText('Password'));
    expect(screen.getByRole('status')).toHaveTextContent(/Constraints not satisfied|fill out this field/i);
    expect(post).not.toHaveBeenCalled();
  });

  it('shows a rejected login and keeps email available for resending verification', async () => {
    vi.mocked(post).mockRejectedValue(new Error('Email or password is invalid, or verification is required'));
    render(<AccountPage />);
    await screen.findByRole('button', { name: 'New shop? Start here' });
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'merchant@example.com' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'test-password-only' } });
    fireEvent.submit(screen.getByLabelText('Password').closest('form')!);
    expect(await screen.findByRole('status')).toHaveTextContent('verification is required');
    fireEvent.click(screen.getByRole('button', { name: 'Resend verification' }));
    expect(screen.getByLabelText('Email')).toHaveValue('merchant@example.com');
    expect(screen.queryByLabelText('Password')).not.toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('consumes a verification fragment only on confirmation then returns to sign in', async () => {
    window.history.replaceState(null, '', '/account#flow=verify&token=test-single-use-token');
    vi.mocked(post).mockResolvedValue({ message: 'Email verified. You can now sign in.' });
    render(<AccountPage />);
    expect(await screen.findByRole('button', { name: 'Verify email' })).toBeEnabled();
    expect(window.location.hash).toBe('');
    expect(post).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Verify email' }));
    await waitFor(() => expect(post).toHaveBeenCalledWith('/auth/verify', { token: 'test-single-use-token' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Email verified');
    expect(screen.getByLabelText('Password')).toHaveAttribute('autocomplete', 'current-password');
  });
});


describe('verification navigation and preview', () => {
  it('links the demo connection page back to merchant account setup', () => {
    render(<ConnectPage />);
    expect(screen.getByRole('link', { name: 'Sign in or create your shop account' })).toHaveAttribute('href', '/account');
  });

  it('explains an empty preview and clears stale messages on a failed reload', async () => {
    vi.mocked(get).mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ id: 'preview', subject: 'Verify your MerchantMind email', status: 'QUEUED', body: 'Open https://other.example/account#private' }])
      .mockRejectedValueOnce(new Error('Preview unavailable'));
    render(<LocalInbox />);
    fireEvent.change(screen.getByLabelText('Preview email address'), { target: { value: 'merchant@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: 'Load preview' }));
    expect(await screen.findByRole('status')).toHaveTextContent('No messages found');
    fireEvent.click(screen.getByRole('button', { name: 'Load preview' }));
    expect(await screen.findByRole('heading', { name: /Verify your MerchantMind email/ })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Open private link' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Load preview' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Preview unavailable');
    expect(screen.queryByRole('heading', { name: /Verify your MerchantMind email/ })).not.toBeInTheDocument();
    expect(screen.queryByText(/No messages found/)).not.toBeInTheDocument();
  });
});
