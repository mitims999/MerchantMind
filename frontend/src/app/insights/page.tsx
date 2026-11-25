'use client';
import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  get, money,
  SegmentSummary, Page_InsightCustomer_, Page_CreditRiskRow_, InsightCustomer, CreditRiskRow,
} from '@/lib/api/business';
import { Notice, Panel, useAction } from '@/components/common/BusinessUI';
import { BAND_STYLE, SEGMENT_TEXT, Segment, segmentsWithPeople, suggestedLimitText } from '@/lib/insights';

const PAGE = 20;

function CustomerRow({ person }: { person: InsightCustomer }) {
  return (
    <li className="border-t py-3 space-y-1">
      <p className="font-medium">{person.name}</p>
      <p className="text-sm">{person.churn.message_hi}</p>
      <p className="text-sm text-slate-600">{person.churn.message_en}</p>
      <p className="text-xs text-slate-500">
        {person.visits} visits · last visit {person.last_visit ?? 'none'} · {money(person.window_spend_paise)} in the last period
        {' · '}{person.can_message_email ? 'can be emailed (consent given)' : 'no email consent'}
      </p>
    </li>
  );
}

function RiskRow({ row }: { row: CreditRiskRow }) {
  const indicator = row.indicator;
  const style = BAND_STYLE[indicator.band];
  const limit = suggestedLimitText(indicator, money);
  return (
    <li className="border-t py-3 space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-medium">{row.name}</span>
        <span className={`rounded-full border px-3 py-0.5 text-sm ${style.tone}`}>
          <span aria-hidden="true">{style.icon} </span>{style.word_hi} · {style.word_en}
        </span>
      </div>
      <p className="text-sm">{indicator.band_label_hi}</p>
      <p className="text-sm text-slate-600">{indicator.band_label_en}</p>
      <p className="text-sm">
        बकाया {money(indicator.facts.outstanding_paise)} (देर से: {money(indicator.facts.overdue_paise)})
        {' · '}Owes {money(indicator.facts.outstanding_paise)} (overdue {money(indicator.facts.overdue_paise)})
      </p>
      <ul className="list-disc pl-5 text-sm">
        {indicator.reasons.map((reason) => (
          <li key={reason.code}>{reason.message_hi} <span className="text-slate-600">{reason.message_en}</span></li>
        ))}
      </ul>
      <p className="text-sm">{limit.hi} · <span className="text-slate-600">{limit.en}</span></p>
      <p className="text-xs text-slate-500">{indicator.disclaimer_hi} {indicator.disclaimer_en}</p>
    </li>
  );
}

export default function Insights() {
  const [summary, setSummary] = useState<SegmentSummary | null>(null);
  const [segment, setSegment] = useState<Segment | null>(null);
  const [people, setPeople] = useState<Page_InsightCustomer_ | null>(null);
  const [offset, setOffset] = useState(0);
  const [risk, setRisk] = useState<Page_CreditRiskRow_ | null>(null);
  const [riskOffset, setRiskOffset] = useState(0);
  const action = useAction();
  const { run } = action;

  const loadSegment = useCallback((name: Segment, start: number) => run(async () => {
    setPeople(await get<Page_InsightCustomer_>(`/insights/segments/${name}?limit=${PAGE}&offset=${start}`));
    setSegment(name);
    setOffset(start);
  }), [run]);
  const loadRisk = useCallback((start: number) => run(async () => {
    setRisk(await get<Page_CreditRiskRow_>(`/insights/credit-risk?limit=${PAGE}&offset=${start}`));
    setRiskOffset(start);
  }), [run]);

  useEffect(() => {
    void run(async () => {
      const result = await get<SegmentSummary>('/insights/segments');
      setSummary(result);
      const first = segmentsWithPeople(result.counts)[0];
      if (first) setPeople(await get<Page_InsightCustomer_>(`/insights/segments/${first}?limit=${PAGE}&offset=0`));
      if (first) setSegment(first);
      setRisk(await get<Page_CreditRiskRow_>(`/insights/credit-risk?limit=${PAGE}&offset=0`));
    });
  }, [run]);

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">ग्राहक जानकारी · Customer insights</h1>
      <Notice text={action.notice} />
      {summary && (
        <Panel title="आपके ग्राहक · Your customers">
          {summary.provisional && (
            <p role="status" className="rounded-lg bg-amber-50 border border-amber-300 p-3 text-sm">
              अभी कम ग्राहकों की खरीदारी दर्ज है, इसलिए ये समूह शुरुआती अनुमान हैं। Fewer than 25 customers have bought, so these groups are early estimates.
            </p>
          )}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {(Object.keys(SEGMENT_TEXT) as Segment[]).map((name) => (
              <button
                key={name}
                type="button"
                disabled={!summary.counts[name]}
                aria-pressed={segment === name}
                onClick={() => void loadSegment(name, 0)}
                className={`rounded-xl border p-3 text-left disabled:opacity-50 ${segment === name ? 'border-emerald-700 bg-emerald-50' : 'bg-white'}`}
              >
                <span className="block text-2xl font-semibold">{summary.counts[name] ?? 0}</span>
                <span className="block text-sm">{SEGMENT_TEXT[name].hi}</span>
                <span className="block text-xs text-slate-600">{SEGMENT_TEXT[name].en}</span>
              </button>
            ))}
          </div>
          <ul className="list-disc pl-5 text-xs text-slate-600">
            {summary.limitations.map((text) => <li key={text}>{text}</li>)}
          </ul>
          <p className="text-xs text-slate-500">Rules {summary.model_version} · as of {summary.as_of}</p>
        </Panel>
      )}
      {segment && people && (
        <Panel title={`${SEGMENT_TEXT[segment].hi} · ${SEGMENT_TEXT[segment].en}`}>
          <p className="text-sm text-slate-600">{SEGMENT_TEXT[segment].hint}</p>
          {(segment === 'AT_RISK' || segment === 'LAPSED') && (
            <p className="text-sm">
              संदेश सिर्फ़ उन्हीं को भेजा जा सकता है जिन्होंने अनुमति दी है।{' '}
              <Link className="underline text-emerald-800" href="/retention">Draft a follow-up message</Link> (only customers who agreed are offered).
            </p>
          )}
          <ul>{people.items.map((person) => <CustomerRow key={person.customer_id} person={person} />)}</ul>
          <div className="flex gap-4 items-center">
            <button disabled={!offset || action.busy} onClick={() => void loadSegment(segment, offset - PAGE)}>Previous</button>
            <span>{people.total} customers</span>
            <button disabled={offset + PAGE >= people.total || action.busy} onClick={() => void loadSegment(segment, offset + PAGE)}>Next</button>
          </div>
        </Panel>
      )}
      <Panel title="उधार का रिकॉर्ड · Credit repayment record">
        <p className="text-sm text-slate-600">
          यह सिर्फ़ आपके अपने रिकॉर्ड पर आधारित एक सुझाव है, फ़ैसला नहीं। A guide from your own records, not a decision and not a credit-bureau score.
        </p>
        {risk && risk.items.length === 0 && <p className="text-sm">No customer has credit records yet.</p>}
        <ul>{risk?.items.map((row) => <RiskRow key={row.customer_id} row={row} />)}</ul>
        {risk && (
          <div className="flex gap-4 items-center">
            <button disabled={!riskOffset || action.busy} onClick={() => void loadRisk(riskOffset - PAGE)}>Previous</button>
            <span>{risk.total} customers with credit</span>
            <button disabled={riskOffset + PAGE >= risk.total || action.busy} onClick={() => void loadRisk(riskOffset + PAGE)}>Next</button>
          </div>
        )}
      </Panel>
    </div>
  );
}
