"use client";

import { useState } from "react";

type Inputs = {
  claims: number;
  waitDays: number;
  reduction: number;
  dailyCost: number;
  chaseMinutes: number;
  hourly: number;
};

const FIELDS: { key: keyof Inputs; label: string; hint: string; min: number; max: number; step: number; fmt: (n: number) => string }[] = [
  { key: "claims", label: "Total-loss claims per year", hint: "Mid-size personal auto carrier", min: 1000, max: 60000, step: 1000, fmt: (n) => n.toLocaleString() },
  { key: "waitDays", label: "Days waiting on documents", hint: "Elapsed days with an open doc request", min: 2, max: 30, step: 1, fmt: (n) => `${n} days` },
  { key: "reduction", label: "Wait time the agent removes", hint: "A pilot target, not a proven result", min: 10, max: 80, step: 5, fmt: (n) => `${n}%` },
  { key: "dailyCost", label: "Rental and storage cost per day", hint: "Blended across claims with each", min: 20, max: 150, step: 5, fmt: (n) => `$${n}` },
  { key: "chaseMinutes", label: "Adjuster minutes chasing, per claim", hint: "Calls, emails, re-requests, diaries", min: 15, max: 240, step: 15, fmt: (n) => `${n} min` },
  { key: "hourly", label: "Loaded adjuster cost per hour", hint: "Salary, benefits and overhead", min: 30, max: 120, step: 5, fmt: (n) => `$${n}` },
];

const money = (n: number) => (n >= 1e6 ? `$${(n / 1e6).toFixed(1)}M` : `$${Math.round(n / 1000).toLocaleString()}K`);

export function RoiCalculator() {
  const [v, setV] = useState<Inputs>({ claims: 12000, waitDays: 12, reduction: 50, dailyCost: 60, chaseMinutes: 90, hourly: 55 });

  const daysSaved = v.waitDays * (v.reduction / 100);
  const indemnityAdj = v.claims * daysSaved * v.dailyCost;
  const AUTOMATED = 0.7; // share of chasing work the agent absorbs
  const hours = (v.claims * v.chaseMinutes * AUTOMATED) / 60;
  const labor = hours * v.hourly;
  const fte = hours / 1600;

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_360px]">
      <div className="pb-card grid gap-x-10 gap-y-7 p-7 sm:grid-cols-2 sm:p-9">
        {FIELDS.map((f) => (
          <label key={f.key} className="block">
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-[15px] font-medium text-[var(--ink)]">{f.label}</span>
              <span className="text-[15px] font-semibold tabular-nums">{f.fmt(v[f.key])}</span>
            </div>
            <input type="range" min={f.min} max={f.max} step={f.step} value={v[f.key]} onChange={(e) => setV({ ...v, [f.key]: Number(e.target.value) })} className="roi-range" />
            <div className="text-[13px] text-[var(--ink-3)]">{f.hint}</div>
          </label>
        ))}
      </div>
      <div className="pb-dark flex flex-col gap-6 p-7 sm:p-9">
        <div className="text-[14px] font-medium text-white/60">A year, illustrated</div>
        <Stat label="Cycle time removed per claim" value={`${daysSaved.toFixed(1)} days`} />
        <Stat label="Rental and storage avoided" value={money(indemnityAdj)} />
        <Stat label="Adjuster hours returned" value={`${Math.round(hours).toLocaleString()}`} sub={`About ${fte.toFixed(1)} FTE, or ${money(labor)}`} />
        <p className="mt-auto border-t border-white/20 pt-5 text-[13px] leading-relaxed text-white/60">
          Assumes the agent absorbs {AUTOMATED * 100}% of chasing work and 1,600 productive hours per FTE. Leaves out subrogation, retention and avoided penalties. Replace every input with the carrier&apos;s own data.
        </p>
      </div>
    </div>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div>
      <div className="text-[15px] text-white/70">{label}</div>
      <div className="mt-1 text-[40px] leading-none font-semibold tracking-[-0.035em] tabular-nums">{value}</div>
      {sub && <div className="mt-2 text-[13px] text-white/60">{sub}</div>}
    </div>
  );
}
