import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { BAND_STYLE, SEGMENT_TEXT, SEGMENT_ORDER, segmentsWithPeople, suggestedLimitText } from '../lib/insights';
import type { PaymentIndicator } from '../lib/api/business';
import { CreditWarningNote } from '../components/common/CreditWarningNote';

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const indicator = (patch: Partial<PaymentIndicator>): PaymentIndicator => ({
  model_version: 'insights-1.0.0', as_of: '2026-01-01', status: 'SCORED', band: 'LOW', band_label_en: '', band_label_hi: '',
  score: 80, reasons: [], suggested_limit_paise: 250000, limit_action: 'SUGGESTED',
  facts: { charges: 5, closed_charges: 5, on_time_closed: 5, avg_days_late: 0, outstanding_paise: 0, overdue_paise: 0,
    max_days_overdue: 0, disputed_charges: 0, tenure_days: 200, rolled_past_30_days: false },
  disclaimer_en: '', disclaimer_hi: '', ...patch,
});

describe('insight wording', () => {
  it('has Hindi and English text for every segment, in a stable order', () => {
    for (const segment of SEGMENT_ORDER) {
      expect(SEGMENT_TEXT[segment].hi.length).toBeGreaterThan(0);
      expect(SEGMENT_TEXT[segment].en.length).toBeGreaterThan(0);
    }
    expect(new Set(SEGMENT_ORDER).size).toBe(7);
  });

  it('never uses colour alone: each band has an icon and words in both languages', () => {
    for (const style of Object.values(BAND_STYLE)) {
      expect(style.icon).not.toBe('');
      expect(style.word_hi).not.toBe('');
      expect(style.word_en).not.toBe('');
    }
    expect(new Set(Object.values(BAND_STYLE).map((s) => s.icon)).size).toBe(4);
  });

  it('lists only segments that have customers, needs-attention first', () => {
    expect(segmentsWithPeople({ LOYAL: 3, AT_RISK: 1, LAPSED: 0 })).toEqual(['AT_RISK', 'LOYAL']);
    expect(segmentsWithPeople({})).toEqual([]);
  });

  it('phrases the limit advice by action', () => {
    const format = (paise: number) => `Rs ${paise / 100}`;
    expect(suggestedLimitText(indicator({}), format).en).toBe('Suggested credit limit: Rs 2500');
    expect(suggestedLimitText(indicator({ limit_action: 'HOLD', suggested_limit_paise: null }), format).en).toMatch(/pause/);
    expect(suggestedLimitText(indicator({ limit_action: 'STARTER_NEEDED', suggested_limit_paise: null }), format).en).toMatch(/small limit/);
  });
});

describe('credit warning on the sale screen', () => {
  const stub = (body: unknown, ok = true) => {
    const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status: ok ? 200 : 500 }));
    vi.stubGlobal('fetch', fetch);
    return fetch;
  };

  it('shows one advisory line in both languages and does not block anything', async () => {
    stub({ warning: { code: 'HIGH_RISK_BAND', message_en: 'This customer is often late.', message_hi: 'यह ग्राहक अक्सर देर करता है।', blocking: false } });
    render(<CreditWarningNote customerId="c1" enabled />);
    await waitFor(() => expect(screen.getByText('This customer is often late.')).toBeTruthy());
    expect(screen.getByText(/यह ग्राहक अक्सर देर करता है/)).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('stays silent when there is no warning, no customer, or credit is not selected', async () => {
    const fetch = stub({ warning: null });
    const { container, rerender } = render(<CreditWarningNote customerId="c1" enabled />);
    await waitFor(() => expect(fetch).toHaveBeenCalled());
    expect(container.textContent).toBe('');
    fetch.mockClear();
    rerender(<CreditWarningNote customerId="" enabled />);
    rerender(<CreditWarningNote customerId="c1" enabled={false} />);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('ignores a failed lookup so a sale can still be recorded', async () => {
    const fetch = stub({ error: { message: 'boom' } }, false);
    const { container } = render(<CreditWarningNote customerId="c1" enabled />);
    await waitFor(() => expect(fetch).toHaveBeenCalled());
    expect(container.textContent).toBe('');
  });
});
