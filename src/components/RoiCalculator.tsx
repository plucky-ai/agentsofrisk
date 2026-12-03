"use client";

import { useState } from "react";

type Inputs = {
  submissions: number;
  incomplete: number;
  chaseMinutes: number;
  hourly: number;
  absorbed: number;
};

/** Every input is the reader's assumption. None of the defaults is a benchmark. */
const FIELDS: { key: keyof Inputs; label: string; hint: string; min: number; max: number; step: number; fmt: (n: number) => string }[] = [
  { key: "submissions", label: "New quote requests per month", hint: "Assumption: one agency's commercial requests", min: 50, max: 5000, step: 50, fmt: (n) => n.toLocaleString("en-US") },
  { key: "incomplete", label: "Share that need documents chased", hint: "Assumption: missing or unusable documents", min: 5, max: 95, step: 5, fmt: (n) => `${n}%` },
  { key: "chaseMinutes", label: "Staff minutes per chase", hint: "Assumption: account manager and producer time asking, reminding and re-checking", min: 5, max: 120, step: 5, fmt: (n) => `${n} min` },
  { key: "hourly", label: "Loaded staff cost per hour", hint: "Assumption: salary, benefits and overhead", min: 30, max: 200, step: 5, fmt: (n) => `$${n}` },
  { key: "absorbed", label: "Chasing the agent takes over", hint: "Assumption: a pilot target, not a result", min: 10, max: 90, step: 5, fmt: (n) => `${n}%` },
];

const money = (n: number) => (n >= 1e6 ? `$${(n / 1e6).toFixed(1)}M` : `$${Math.round(n / 1000).toLocaleString("en-US")}K`);

const HOURS_PER_FTE = 1600;

export function RoiCalculator() {
  const [v, setV] = useState<Inputs>({ submissions: 500, incomplete: 50, chaseMinutes: 30, hourly: 80, absorbed: 50 });

  const chased = v.submissions * 12 * (v.incomplete / 100);
  const hours = (chased * v.chaseMinutes * (v.absorbed / 100)) / 60;
  const cost = hours * v.hourly;
  const fte = hours / HOURS_PER_FTE;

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
        <div className="text-[14px] font-medium text-white/60">A year, from your assumptions</div>
        <Stat label="Quote requests chased" value={Math.round(chased).toLocaleString("en-US")} />
        <Stat label="Staff hours returned" value={Math.round(hours).toLocaleString("en-US")} sub={`About ${fte.toFixed(1)} FTE at ${HOURS_PER_FTE.toLocaleString("en-US")} hours a year`} />
        <Stat label="Cost of that time" value={money(cost)} />
        <p className="mt-auto border-t border-white/20 pt-5 text-[13px] leading-relaxed text-white/60">
          Arithmetic on the inputs you set, nothing more. The starting values are placeholders, not benchmarks. It leaves out accounts won by quoting sooner, which we have not measured.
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
