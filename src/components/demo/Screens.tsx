import { useEffect, useRef } from "react";
import { FACTS, type Step } from "@/lib/claims/scenario";
import type { Requirement } from "@/lib/claims/types";


const CHANNEL: Record<Requirement["channel"], string> = {
  sms: "SMS + secure link",
  email: "Email",
  records_request: "Records request",
  vendor_order: "Vendor order",
};

export function AgentConsole({ checklist }: { checklist: Requirement[] }) {
  const groups = new Map<string, Requirement[]>();
  for (const r of checklist) groups.set(r.from, [...(groups.get(r.from) ?? []), r]);
  const drafts = [...groups.entries()];

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-md border border-neutral-200 bg-white shadow-sm">
      <div className="flex items-center justify-between border-b border-neutral-200 bg-neutral-50 px-3 py-2">
        <div className="text-xs font-semibold text-neutral-800">Outreach review · {FACTS.claimNumber}</div>
        <span className="rounded bg-[#111] px-2 py-1 text-[11px] font-medium text-white">Approve all ({drafts.length})</span>
      </div>
      <div className="flex-1 space-y-2 overflow-y-auto p-3">
        {drafts.map(([to, reqs]) => (
          <div key={to} className="rounded border border-neutral-200 p-2.5">
            <div className="flex flex-wrap items-center justify-between gap-1">
              <div className="text-xs font-semibold text-neutral-800">To: {to}</div>
              <span className="rounded bg-neutral-100 px-1.5 py-0.5 text-[10px] text-neutral-600">{CHANNEL[reqs[0].channel]}</span>
            </div>
            <div className="mt-1 text-[11px] leading-relaxed text-neutral-600">{draftText(to, reqs)}</div>
            <div className="mt-1.5 flex flex-wrap gap-1">
              {reqs.map((r) => (
                <span key={r.doc} className="rounded bg-[#f5f5f7] px-1.5 py-0.5 text-[10px] text-[#111]">
                  {r.name}
                </span>
              ))}
            </div>
          </div>
        ))}
        <div className="rounded border border-dashed border-neutral-300 p-2 text-[11px] text-neutral-500">
          Follow-up policy: insured at 24h / 72h, then call task to adjuster · lender at 24h / 48h · records daily until posted. Quiet hours 8pm to 8am local.
        </div>
      </div>
    </div>
  );
}

function draftText(to: string, reqs: Requirement[]) {
  if (to === FACTS.insured.name)
    return `Hi Dana, this is Pecan Street Mutual about your claim ${FACTS.claimNumber}. Sorry about the accident. To move your claim forward we need ${reqs.length} items. It takes about 5 minutes from your phone: [secure link]`;
  if (to === FACTS.lienholder?.name)
    return `Re: ${FACTS.insured.name}, acct ${FACTS.lienholder?.account}, VIN ${FACTS.vehicle.vin}. Please send a 10-day payoff letter with good-through date and remittance instructions. Borrower authorization attached.`;
  if (to.includes("CRIS")) return `Request CR-3 for crash on 11/30/2026, Travis County, involving VIN ${FACTS.vehicle.vin}. Poll daily until posted.`;
  return `Order market valuation for VIN ${FACTS.vehicle.vin}, ${FACTS.vehicle.year} ${FACTS.vehicle.make} ${FACTS.vehicle.model}, ZIP 78741.`;
}

function Bubble({ from, children }: { from: "them" | "me"; children: React.ReactNode }) {
  return (
    <div className={`flex ${from === "me" ? "justify-end" : "justify-start"}`}>
      <div className={`max-w-[85%] rounded-2xl px-3 py-1.5 text-[12px] leading-snug ${from === "me" ? "bg-sky-500 text-white" : "bg-neutral-200 text-neutral-900"}`}>{children}</div>
    </div>
  );
}

export function Phone({ thread }: { thread: "initial" | "rejected" }) {
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" });
  }, [thread]);
  return (
    <div className="flex h-full items-center justify-center rounded-md bg-gradient-to-br from-neutral-100 to-neutral-200 p-3">
      <div className="flex h-full max-h-[460px] w-[250px] flex-col overflow-hidden rounded-[28px] border-[6px] border-neutral-900 bg-white shadow-xl">
        <div className="border-b border-neutral-200 bg-neutral-50 py-2 text-center text-[11px] font-semibold text-neutral-700">Pecan Street Mutual Claims</div>
        <div ref={scroller} className="flex-1 space-y-2 overflow-y-auto p-2.5">
          <Bubble from="them">Hi Dana, this is Pecan Street Mutual about claim {FACTS.claimNumber}. To move it forward we need 4 things: photos, your title, and 2 quick e-signatures. About 5 min: psm.claims/u/8Kq2</Bubble>
          <Bubble from="me">Ok doing it now</Bubble>
          <div className="rounded-xl border border-neutral-200 p-2 text-[11px] text-neutral-700">
            <div className="mb-1 font-semibold">Uploaded</div>
            <div>✓ 9 damage photos</div>
            <div>✓ Title photo</div>
            <div>✓ POA (e-signed)</div>
            <div>✓ Odometer statement (e-signed)</div>
          </div>
          {thread === "rejected" && (
            <>
              <Bubble from="them">Thanks Dana, the photos and forms look good. One fix: we need the <b>back</b> of your title too (the section with the lienholder). Example: psm.claims/u/8Kq2#title</Bubble>
              <div className="mx-auto w-[70%] rounded-lg border border-dashed border-sky-400 bg-sky-50 p-2 text-center text-[10px] text-sky-800">[example image: back of TX title, lien section highlighted]</div>
            </>
          )}
        </div>
        <div className="border-t border-neutral-200 px-2 py-1.5 text-[10px] text-neutral-400">Text message · Reply STOP to opt out</div>
      </div>
    </div>
  );
}

export function Email({ step }: { step: Step }) {
  const v = step.validations.find((x) => x.doc === "payoff");
  return (
    <div className="flex h-full flex-col overflow-hidden rounded-md border border-neutral-200 bg-white text-[12px] shadow-sm">
      <div className="border-b border-neutral-200 bg-neutral-50 px-3 py-2 font-semibold text-neutral-800">Re: Payoff request: {FACTS.insured.name} / acct {FACTS.lienholder?.account}</div>
      <div className="flex-1 space-y-2 overflow-y-auto p-3">
        <Msg who="Agents of Risk → payoffs@summitautocredit.example" when="Nov 30, 09:18">Please provide a 10-day payoff letter… Borrower authorization attached.</Msg>
        <Msg who="Agents of Risk → payoffs@summitautocredit.example" when="Dec 1, 09:18" tag="Follow-up #1">Following up on the request below. Signed authorization and VIN re-attached for convenience.</Msg>
        <Msg who="Summit Auto Credit → claims" when="Dec 2, 10:29" tag="📎 payoff_letter.pdf">Please see the attached payoff letter.</Msg>
        {v && (
          <div className="rounded border border-black/10 bg-[#f5f5f7] p-2.5">
            <div className="mb-1 text-[11px] font-semibold text-[#111]">Extracted from payoff_letter.pdf → validated</div>
            <ul className="space-y-0.5 text-[11px]">
              {v.checks.map((c) => (
                <li key={c.label} className={c.ok ? "text-emerald-800" : "text-rose-700"}>
                  {c.ok ? "✓" : "✗"} {c.label}
                  {c.detail ? <span className="text-neutral-500"> ({c.detail})</span> : null}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}

function Msg({ who, when, tag, children }: { who: string; when: string; tag?: string; children: React.ReactNode }) {
  return (
    <div className="rounded border border-neutral-200 p-2">
      <div className="flex flex-wrap justify-between gap-1 text-[11px] text-neutral-500">
        <span className="font-medium text-neutral-700">{who}</span>
        <span>{when}</span>
      </div>
      {tag && <span className="mt-1 inline-block rounded bg-neutral-100 px-1.5 text-[10px] text-neutral-600">{tag}</span>}
      <div className="mt-1 text-neutral-700">{children}</div>
    </div>
  );
}

