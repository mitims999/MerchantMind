import type { InsightCustomer, PaymentIndicator } from './api/business';

export type Segment = InsightCustomer['segment'];
export type Band = PaymentIndicator['band'];

export const SEGMENT_ORDER: Segment[] = ['AT_RISK', 'LAPSED', 'CHAMPION', 'LOYAL', 'NEW', 'ONE_TIME', 'NO_PURCHASES'];

// Hindi first: many shopkeepers read Hindi before English. Wording avoids judging the customer.
export const SEGMENT_TEXT: Record<Segment, { hi: string; en: string; hint: string }> = {
  CHAMPION: { hi: 'सबसे अच्छे ग्राहक', en: 'Best customers', hint: 'Buy often and spend more than most of your customers.' },
  LOYAL: { hi: 'नियमित ग्राहक', en: 'Regular customers', hint: 'Come back steadily.' },
  NEW: { hi: 'नए ग्राहक', en: 'New customers', hint: 'First purchases in the last 30 days.' },
  ONE_TIME: { hi: 'एक बार आए', en: 'Came once', hint: 'One purchase, not seen since.' },
  AT_RISK: { hi: 'हाल में नहीं आए', en: 'Not seen recently', hint: 'Away for much longer than their usual gap.' },
  LAPSED: { hi: 'काफ़ी समय से नहीं आए', en: 'Not seen for a long time', hint: 'Away far longer than their usual gap.' },
  NO_PURCHASES: { hi: 'अभी खरीदारी नहीं', en: 'No purchases yet', hint: 'Saved as a customer but no recorded sale.' },
};

// Colour is never the only signal: every band also has an icon and a word.
export const BAND_STYLE: Record<Band, { icon: string; tone: string; word_hi: string; word_en: string }> = {
  LOW: { icon: '✓', tone: 'border-emerald-300 bg-emerald-50 text-emerald-900', word_hi: 'कम जोखिम', word_en: 'Low risk' },
  MEDIUM: { icon: '!', tone: 'border-amber-300 bg-amber-50 text-amber-900', word_hi: 'थोड़ा ध्यान दें', word_en: 'Keep an eye' },
  HIGH: { icon: '▲', tone: 'border-red-300 bg-red-50 text-red-900', word_hi: 'ज़्यादा जोखिम', word_en: 'Higher risk' },
  INSUFFICIENT_DATA: { icon: '…', tone: 'border-slate-300 bg-slate-50 text-slate-800', word_hi: 'अभी जानकारी कम', word_en: 'Not enough history' },
};

export function bandStyle(band: Band) {
  return BAND_STYLE[band];
}

/** The segments to show first: those that need the merchant's attention. */
export function segmentsWithPeople(counts: Record<string, number>): Segment[] {
  return SEGMENT_ORDER.filter((segment) => (counts[segment] ?? 0) > 0);
}

export function suggestedLimitText(indicator: PaymentIndicator, format: (paise: number) => string): { hi: string; en: string } {
  if (indicator.limit_action === 'HOLD') return { hi: 'अभी नया उधार रोकना ठीक रहेगा', en: 'Better to pause new credit for now' };
  if (indicator.limit_action === 'SUGGESTED' && indicator.suggested_limit_paise != null) {
    const amount = format(indicator.suggested_limit_paise);
    return { hi: `सुझाया गया उधार सीमा: ${amount}`, en: `Suggested credit limit: ${amount}` };
  }
  return { hi: 'छोटी सीमा से शुरू करें', en: 'Start with a small limit' };
}
