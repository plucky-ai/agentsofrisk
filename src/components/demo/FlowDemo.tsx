"use client";

import { useEffect, useMemo, useState } from "react";
import { runScenario, type Phase, type Variant } from "@/lib/claims/scenario";
import { ClaimCenter } from "./ClaimCenter";
import { AgentConsole, Email, Phone } from "./Screens";
import { StatusPill } from "./ui";

const PHASES: Phase[] = ["Initiation", "Gap analysis", "Outreach", "Collection", "Resolution"];

export function FlowDemo() {
  const [variant, setVariant] = useState<Variant>("clean");
  const [i, setI] = useState(0);
  const [playing, setPlaying] = useState(false);
  const { checklist, steps, deadlines } = useMemo(() => runScenario(variant), [variant]);
  const step = steps[i];
  const last = steps.length - 1;

  useEffect(() => {
    if (!playing) return;
    const t = setTimeout(() => {
      if (i + 1 >= last) setPlaying(false);
      setI(Math.min(last, i + 1));
    }, 4500);
    return () => clearTimeout(t);
  }, [playing, i, last]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && ["INPUT", "TEXTAREA"].includes(e.target.tagName)) return;
      if (e.key === "ArrowRight") setI((n) => Math.min(last, n + 1));
      if (e.key === "ArrowLeft") setI((n) => Math.max(0, n - 1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [last]);

  const verified = checklist.filter((r) => step.status[r.doc] === "verified").length;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
      {/* Controls */}
      <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 px-4 py-3">
        <div className="text-sm font-semibold text-slate-900">Total-loss auto claim · Texas</div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg bg-slate-100 p-0.5 text-xs">
            {(
              [
                ["clean", "Clean file"],
                ["negative_equity", "Negative equity"],
              ] as const
            ).map(([v, label]) => (
              <button
                key={v}
                onClick={() => setVariant(v)}
                className={`rounded-md px-2.5 py-1 font-medium ${variant === v ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800"}`}
              >
                {label}
              </button>
            ))}
          </div>
          <button onClick={() => setI((n) => Math.max(0, n - 1))} disabled={i === 0} className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 disabled:opacity-40">
            ← Back
          </button>
          <button
            onClick={() => {
              if (i >= last) setI(0);
              setPlaying((p) => !p);
            }}
            className="rounded-lg bg-slate-900 px-3 py-1 text-xs font-medium text-white"
          >
            {playing ? "Pause" : i >= last ? "Replay" : "Play"}
          </button>
          <button onClick={() => setI((n) => Math.min(last, n + 1))} disabled={i === last} className="rounded-lg bg-indigo-600 px-2.5 py-1 text-xs font-medium text-white disabled:opacity-40">
            Next →
          </button>
        </div>
      </div>

      {/* Phase rail */}
      <div className="overflow-x-auto border-b border-slate-200 px-4 py-3">
        <ol className="flex min-w-[640px] gap-1">
          {steps.map((s, idx) => {
            const active = idx === i;
            const done = idx < i;
            return (
              <li key={s.id} className="flex-1">
                <button onClick={() => { setI(idx); setPlaying(false); }} className="group w-full text-left">
                  <div className={`h-1.5 rounded-full ${active ? "bg-indigo-600" : done ? "bg-indigo-300" : "bg-slate-200 group-hover:bg-slate-300"}`} />
                  <div className={`mt-1.5 text-[10px] font-medium uppercase tracking-wide ${active ? "text-indigo-700" : "text-slate-400"}`}>
                    {s.day} · {s.time}
                  </div>
                  <div className={`text-[11px] leading-tight ${active ? "font-semibold text-slate-900" : "text-slate-500"}`}>{s.phase}</div>
                </button>
              </li>
            );
          })}
        </ol>
        <div className="mt-2 hidden gap-1 text-[10px] text-slate-400 sm:flex">
          {PHASES.map((p) => (
            <span key={p} className={`rounded px-1.5 py-0.5 ${p === step.phase ? "bg-indigo-50 text-indigo-700" : ""}`}>
              {p}
            </span>
          ))}
        </div>
      </div>

      <div className="grid gap-0 lg:grid-cols-[340px_1fr]">
        {/* Narrative + agent */}
        <div className="space-y-4 border-b border-slate-200 p-4 lg:border-r lg:border-b-0">
          <div>
            <div className="text-xs font-medium text-indigo-700">
              Step {i + 1} of {steps.length} · {step.day}, {step.time}
            </div>
            <h3 className="mt-1 text-lg leading-snug font-semibold text-slate-900">{step.title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">{step.narrative}</p>
            {step.human && (
              <div className="mt-3 inline-flex items-center gap-2 rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs font-medium text-amber-900 ring-1 ring-amber-200 ring-inset">
                <span>👤</span> Human in the loop: {step.human}
              </div>
            )}
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between text-xs font-semibold text-slate-700">
              <span>Agent activity</span>
              <span className="font-normal text-slate-400">computed live by the rules + validation engine</span>
            </div>
            <div className="space-y-1 rounded-lg bg-slate-950 p-3 font-mono text-[11px] leading-relaxed text-slate-200">
              {step.log.length === 0 && <div className="text-slate-500">—</div>}
              {step.log.map((l, k) => (
                <div key={k} className={l.includes("✗") || l.startsWith("ESCALATED") ? "text-rose-300" : l.includes("✓") ? "text-emerald-300" : ""}>
                  <span className="text-slate-500">›</span> {l}
                </div>
              ))}
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between text-xs font-semibold text-slate-700">
              <span>Documentation</span>
              <span className="font-normal text-slate-500">
                {verified}/{checklist.length} verified
              </span>
            </div>
            <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
              {checklist.map((r) => (
                <li key={r.doc} className="flex items-center justify-between gap-2 px-2.5 py-1.5 text-xs">
                  <span className="truncate text-slate-700">{r.name}</span>
                  <StatusPill s={step.status[r.doc]} />
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Screen */}
        <div className="min-w-0 bg-slate-50 p-3 sm:p-4">
          <div className="h-[520px]">
            {step.screen.kind === "cc" && <ClaimCenter tab={step.screen.tab} step={step} checklist={checklist} variant={variant} decideBy={deadlines.decideBy} />}
            {step.screen.kind === "console" && <AgentConsole checklist={checklist} />}
            {step.screen.kind === "phone" && <Phone thread={step.screen.thread} />}
            {step.screen.kind === "email" && <Email step={step} />}
          </div>
          <div className="mt-2 text-center text-[11px] text-slate-400">Use ← → keys to step through. Synthetic data; all names are fictional.</div>
        </div>
      </div>
    </div>
  );
}
