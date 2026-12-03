import { ADJUSTER, FACTS, type Step, type Variant } from "@/lib/claims/scenario";
import type { Requirement } from "@/lib/claims/types";
import { StatusPill, usd } from "./ui";

type Tab = "summary" | "documents" | "activities" | "notes" | "financials";

const NAV: { label: string; tab?: Tab }[] = [
  { label: "Summary", tab: "summary" },
  { label: "Workplan", tab: "activities" },
  { label: "Loss Details" },
  { label: "Exposures" },
  { label: "Parties Involved" },
  { label: "Policy" },
  { label: "Financials", tab: "financials" },
  { label: "Notes", tab: "notes" },
  { label: "Documents", tab: "documents" },
  { label: "History" },
];

function Panel({ title, children, right }: { title: string; children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <div className="border border-[#c9d2dc] bg-white">
      <div className="flex items-center justify-between border-b border-[#c9d2dc] bg-[#e8edf2] px-2 py-1 text-[11px] font-semibold text-[#2b3a4a]">
        <span>{title}</span>
        {right}
      </div>
      <div className="p-2">{children}</div>
    </div>
  );
}

function Field({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="flex gap-2 py-0.5 text-[11px]">
      <span className="w-28 shrink-0 text-right text-[#5b6b7c]">{k}:</span>
      <span className="text-[#1d2833]">{v}</span>
    </div>
  );
}

function Grid({ head, rows, compact }: { head: string[]; rows: React.ReactNode[][]; compact?: boolean }) {
  return (
    <div className="overflow-x-auto">
      <table className={`w-full text-[11px] ${compact ? "" : "min-w-[420px]"}`}>
        <thead>
          <tr className="bg-[#f2f5f8] text-left text-[#43546a]">
            {head.map((h) => (
              <th key={h} className="border-b border-[#d7dee6] px-1.5 py-1 font-semibold">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="odd:bg-white even:bg-[#fafbfc]">
              {r.map((c, j) => (
                <td key={j} className="border-b border-[#eef1f4] px-1.5 py-1 align-top text-[#1d2833]">
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const AGENT = <span className="font-medium text-indigo-700">Agents of Risk (svc)</span>;

export function ClaimCenter({ tab, step, checklist, variant, decideBy }: { tab: Tab; step: Step; checklist: Requirement[]; variant: Variant; decideBy?: string }) {
  const closed = step.id === "close";
  const verified = checklist.filter((r) => step.status[r.doc] === "verified").length;
  const s = step.settlement;

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-md border border-[#9fb0c2] bg-[#f4f6f8] font-[Arial,Helvetica,sans-serif] shadow-sm">
      {/* Top bar */}
      <div className="flex items-center gap-4 bg-[#22313f] px-3 py-1.5 text-[11px] text-[#cfd9e3]">
        <span className="font-semibold text-white">ClaimCenter</span>
        <div className="hidden gap-3 sm:flex">
          {["Desktop", "Claim", "Search", "Address Book", "Dashboard", "Team", "Administration"].map((t) => (
            <span key={t} className={t === "Claim" ? "text-white underline underline-offset-4" : ""}>
              {t}
            </span>
          ))}
        </div>
        <span className="ml-auto">{ADJUSTER}</span>
      </div>
      {/* Claim info bar */}
      <div className="flex flex-wrap gap-x-4 gap-y-0.5 border-b border-[#c9d2dc] bg-[#dfe6ed] px-3 py-1 text-[11px] text-[#2b3a4a]">
        <b>Claim {FACTS.claimNumber}</b>
        <span>Insured: {FACTS.insured.name}</span>
        <span>DOL: 11/30/2026</span>
        <span>
          Status: <b className={closed ? "text-slate-600" : "text-emerald-700"}>{closed ? "Closed" : "Open"}</b>
        </span>
        <span>Adjuster: {ADJUSTER}</span>
      </div>

      <div className="flex min-h-0 flex-1">
        {/* Left nav */}
        <div className="hidden w-32 shrink-0 border-r border-[#c9d2dc] bg-[#eceff3] py-1 text-[11px] md:block">
          <div className="px-2 pb-1 font-semibold text-[#5b6b7c]">Actions ▾</div>
          {NAV.map((n) => (
            <div key={n.label} className={`px-2 py-[3px] ${n.tab === tab ? "bg-[#2f6db5] font-semibold text-white" : "text-[#22313f]"}`}>
              {n.label}
            </div>
          ))}
        </div>

        {/* Main */}
        <div className="min-w-0 flex-1 space-y-2 overflow-y-auto p-2">
          {tab === "summary" && (
            <>
              <div className="text-[13px] font-semibold text-[#22313f]">Summary</div>
              <div className="grid gap-2 lg:grid-cols-2">
                <Panel title="Claim Information">
                  <Field k="Loss Cause" v="Collision: rear-ended" />
                  <Field k="Loss Location" v="I-35 S @ Riverside Dr, Austin TX" />
                  <Field k="Vehicle" v={`${FACTS.vehicle.year} ${FACTS.vehicle.make} ${FACTS.vehicle.model}`} />
                  <Field k="VIN" v={FACTS.vehicle.vin} />
                  <Field k="Lienholder" v={FACTS.lienholder?.name} />
                  <Field k="Police Report" v="Yes (Austin PD)" />
                </Panel>
                <Panel title="Exposures">
                  <Grid
                    head={["Type", "Claimant", "Status", "Reserve"]}
                    rows={[
                      ["Vehicle", FACTS.insured.name, "Open", usd(20000)],
                      ["Rental", FACTS.insured.name, "Open", usd(900)],
                    ]}
                  />
                  <div className="mt-2 text-[11px] text-[#5b6b7c]">Repair estimate: {usd(FACTS.repairEstimate)} · Est. ACV: {usd(FACTS.acvEstimate)}</div>
                </Panel>
              </div>
              <Panel title="Activities">
                <Grid head={["Due", "Subject", "Assigned To"]} rows={[["12/01/2026", "Make initial contact with insured", ADJUSTER], ["12/01/2026", "Review vehicle damage", ADJUSTER]]} />
              </Panel>
            </>
          )}

          {tab === "documents" && (
            <>
              <div className="text-[13px] font-semibold text-[#22313f]">Documents</div>
              <Panel title={`Required documents (Agents of Risk) · ${verified}/${checklist.length} verified`} right={<span className="font-normal text-indigo-700">rule pack: TX personal auto v3</span>}>
                <Grid
                  head={["Document", "From", "Why", "Source", "Status"]}
                  rows={checklist.map((r) => [r.name, r.from, r.reason, <span key="s" className="text-[#5b6b7c]">{r.source}</span>, <StatusPill key="p" s={step.status[r.doc]} />])}
                />
              </Panel>
              <Panel title="Attached documents">
                <div className="text-[11px] text-[#5b6b7c]">No documents attached.</div>
              </Panel>
            </>
          )}

          {tab === "notes" && (
            <>
              <div className="text-[13px] font-semibold text-[#22313f]">Notes</div>
              <Panel title="12/03/2026 14:02 · Liability · Author: Agents of Risk (svc)">
                <div className="space-y-1 text-[11px] leading-relaxed text-[#1d2833]">
                  <p>
                    <b>CR-3 retrieved</b> (CR3-26-1130-04471, Austin PD). Crash date and insured VIN match this loss.
                  </p>
                  <p>
                    Unit 1 (VIN 1HGCV1F34LA902215) cited: <b>Tex. Transp. Code §545.062, following too closely</b>. Unit 2 = insured vehicle, no citation.
                  </p>
                  <p>Recommend: liability 100% adverse. Subrogation opportunity flagged for adjuster review. Report attached to Documents.</p>
                  <p className="text-[#5b6b7c]">Source: CR-3 p.1 narrative, p.2 citations. Liability is a recommendation, not a determination.</p>
                </div>
              </Panel>
              <Panel title="12/02/2026 10:31 · Total loss · Author: Agents of Risk (svc)">
                <div className="text-[11px] text-[#1d2833]">Payoff letter verified (lender, account, good-through). Title back side received, lien section present. Valuation ACV {usd(24850)}.</div>
              </Panel>
            </>
          )}

          {tab === "activities" && s && (
            <>
              <div className="text-[13px] font-semibold text-[#22313f]">Workplan</div>
              <Panel title={s.escalate ? "⚠ ESCALATION: Negative equity on total loss" : "Ready for settlement decision"} right={<span className="font-normal">Assigned: {ADJUSTER} · Priority: {s.escalate ? "Urgent" : "High"}</span>}>
                <div className="grid gap-3 lg:grid-cols-2">
                  <div>
                    <Field k="Docs" v={`${checklist.length}/${checklist.length} verified (see Documents)`} />
                    <Field k="Liability" v="Adverse 100% (CR-3), subro flagged" />
                    <Field k="§542.056 decide by" v={decideBy ?? "n/a"} />
                    <Field k="Agent may" v="Propose only. Payment needs adjuster approval." />
                  </div>
                  <Grid
                    compact
                    head={["Settlement (proposed)", "Amount"]}
                    rows={[
                      ["ACV (valuation report)", usd(s.acv)],
                      ["Less deductible (policy)", `−${usd(s.deductible)}`],
                      [<b key="n">Net</b>, <b key="nv">{usd(s.net)}</b>],
                      [`To ${FACTS.lienholder?.name} (payoff letter)`, usd(s.toLender)],
                      [`To ${FACTS.insured.name}`, usd(s.toInsured)],
                    ]}
                  />
                </div>
                {s.escalate && <div className="mt-2 border border-rose-300 bg-rose-50 p-2 text-[11px] text-rose-800">{s.reason}</div>}
              </Panel>
              <Panel title="Closed by agent">
                <Grid
                  head={["Subject", "Closed"]}
                  rows={[
                    ["Obtain damage photos", "11/30 19:43"],
                    ["Obtain title + POA + odometer", "12/02 10:30"],
                    ["Obtain lien payoff", "12/02 10:30"],
                    ["Obtain police report", "12/03 14:02"],
                  ]}
                />
              </Panel>
            </>
          )}

          {tab === "financials" && s && (
            <>
              <div className="text-[13px] font-semibold text-[#22313f]">Financials: Payments</div>
              <Panel title="Payments">
                <Grid
                  head={["Payee", "Exposure", "Amount", "Approved by", "Status"]}
                  rows={[
                    [FACTS.lienholder?.name, "Vehicle", usd(s.toLender), ADJUSTER, "Issued"],
                    ...(s.toInsured > 0 ? [[FACTS.insured.name, "Vehicle", usd(s.toInsured), ADJUSTER, "Issued"]] : []),
                  ]}
                />
              </Panel>
              <div className="grid gap-2 lg:grid-cols-2">
                <Panel title="Claim">
                  <Field k="Status" v={<b>Closed</b>} />
                  <Field k="Cycle time" v="4.1 days" />
                  <Field k="Salvage" v="Assigned to auction vendor" />
                </Panel>
                <Panel title="Recovery">
                  <Field k="Subrogation" v="Referred, demand package prefilled" />
                  {variant === "negative_equity" && <Field k="GAP" v="Docs sent to GAP carrier" />}
                </Panel>
              </div>
            </>
          )}
          <div className="pt-1 text-[10px] text-[#7a8796]">
            Illustrative mock of a Guidewire ClaimCenter screen. {AGENT} writes through the ClaimCenter Cloud API as a service account.
          </div>
        </div>
      </div>
    </div>
  );
}
