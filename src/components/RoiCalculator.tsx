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
  { key: "reduction", label: "Wait time removed by agent", hint: "Pilot target, not a proven result", min: 10, max: 80, step: 5, fmt: (n) => `${n}%` },
  { key: "dailyCost", label: "Rental + storage cost per day", hint: "Blended across claims with each", min: 20, max: 150, step: 5, fmt: (n) => `$${n}` },
  { key: "chaseMinutes", label: "Adjuster minutes chasing per claim", hint: "Calls, emails, re-requests, diaries", min: 15, max: 240, step: 15, fmt: (n) => `${n} min` },
  { key: "hourly", label: "Loaded adjuster cost per hour", hint: "Salary + benefits + overhead", min: 30, max: 120, step: 5, fmt: (n) => `$${n}` },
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
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <div className="grid gap-4 sm:grid-cols-2">
        {FIELDS.map((f) => (
          <label key={f.key} className="block rounded-xl border border-slate-200 bg-white p-3">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-sm font-medium text-slate-800">{f.label}</span>
              <span className="text-sm font-semibold text-indigo-700 tabular-nums">{f.fmt(v[f.key])}</span>
            </div>
            <input
              type="range"
              min={f.min}
              max={f.max}
              step={f.step}
              value={v[f.key]}
              onChange={(e) => setV({ ...v, [f.key]: Number(e.target.value) })}
              className="mt-2 w-full accent-indigo-600"
            />
            <div className="text-xs text-slate-500">{f.hint}</div>
          </label>
        ))}
      </div>
      <div className="flex flex-col gap-3 rounded-2xl bg-slate-900 p-5 text-white">
        <div className="text-xs font-medium tracking-wide text-slate-400 uppercase">Annual impact (illustrative)</div>
        <Stat label="Cycle time removed per claim" value={`${daysSaved.toFixed(1)} days`} />
        <Stat label="Rental + storage avoided" value={money(indemnityAdj)} />
        <Stat label="Adjuster hours returned" value={`${Math.round(hours).toLocaleString()} h`} sub={`≈ ${fte.toFixed(1)} FTE · ${money(labor)}`} />
        <div className="mt-auto border-t border-slate-700 pt-3 text-xs leading-relaxed text-slate-400">
          Assumes the agent absorbs {AUTOMATED * 100}% of chasing work and 1,600 productive hours per FTE. Excludes subrogation lift, customer retention and regulatory penalty avoidance. Every input should be replaced with the carrier&apos;s own data during discovery.
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div>
      <div className="text-sm text-slate-300">{label}</div>
      <div className="text-3xl font-semibold tabular-nums">{value}</div>
      {sub && <div className="text-xs text-slate-400">{sub}</div>}
    </div>
  );
}
