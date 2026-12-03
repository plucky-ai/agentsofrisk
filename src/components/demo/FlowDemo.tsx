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
    <div>
      {/* Controls */}
      <div className="flex flex-wrap items-center gap-3 border-b border-neutral-200 px-4 py-3">
        <div className="text-sm font-semibold text-neutral-900">Total-loss auto claim · Texas</div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <div className="flex rounded-full bg-neutral-100 p-0.5 text-xs">
            {(
              [
                ["clean", "Clean file"],
                ["negative_equity", "Negative equity"],
              ] as const
            ).map(([v, label]) => (
              <button
                key={v}
                onClick={() => setVariant(v)}
                className={`rounded-full px-3 py-1 font-medium ${variant === v ? "bg-white text-neutral-900 shadow-sm" : "text-neutral-500 hover:text-neutral-800"}`}
              >
                {label}
              </button>
            ))}
          </div>
          <button onClick={() => setI((n) => Math.max(0, n - 1))} disabled={i === 0} className="rounded-full border border-neutral-300 px-3 py-1 text-xs font-medium text-neutral-700 disabled:opacity-40">
            ← Back
          </button>
          <button
            onClick={() => {
              if (i >= last) setI(0);
              setPlaying((p) => !p);
            }}
            className="rounded-full border border-neutral-300 px-3 py-1 text-xs font-medium text-neutral-700"
          >
            {playing ? "Pause" : i >= last ? "Replay" : "Play"}
          </button>
          <button onClick={() => setI((n) => Math.min(last, n + 1))} disabled={i === last} className="rounded-full bg-[#111] px-3.5 py-1 text-xs font-medium text-white disabled:opacity-40">
            Next →
          </button>
        </div>
      </div>

      {/* Phase rail */}
      <div className="overflow-x-auto border-b border-neutral-200 px-4 py-3">
        <ol className="flex min-w-[640px] gap-1">
          {steps.map((s, idx) => {
            const active = idx === i;
            const done = idx < i;
            return (
              <li key={s.id} className="flex-1">
                <button onClick={() => { setI(idx); setPlaying(false); }} className="group w-full text-left">
                  <div className={`h-1.5 rounded-full ${active ? "bg-[#111]" : done ? "bg-black/30" : "bg-neutral-200 group-hover:bg-neutral-300"}`} />
                  <div className={`mt-1.5 text-[10px] font-medium uppercase tracking-wide ${active ? "text-[#111]" : "text-neutral-400"}`}>
                    {s.day} · {s.time}
                  </div>
                  <div className={`text-[11px] leading-tight ${active ? "font-semibold text-neutral-900" : "text-neutral-500"}`}>{s.phase}</div>
                </button>
              </li>
            );
          })}
        </ol>
        <div className="mt-2 hidden gap-1 text-[10px] text-neutral-400 sm:flex">
          {PHASES.map((p) => (
            <span key={p} className={`rounded px-1.5 py-0.5 ${p === step.phase ? "bg-[#f5f5f7] text-[#111]" : ""}`}>
              {p}
            </span>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-0 lg:grid-cols-[340px_1fr]">
        {/* Narrative + agent */}
        <div className="min-w-0 space-y-4 border-b border-neutral-200 p-4 lg:border-r lg:border-b-0">
          <div>
            <div className="text-xs font-medium text-[#111]">
              Step {i + 1} of {steps.length} · {step.day}, {step.time}
            </div>
            <h3 className="mt-1 text-lg leading-snug font-semibold text-neutral-900">{step.title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-neutral-600">{step.narrative}</p>
            {step.human && (
              <div className="mt-3 inline-flex items-center gap-2 rounded-2xl bg-white px-3 py-1.5 text-xs font-medium text-neutral-900 ring-1 ring-black/15 ring-inset">
                <span aria-hidden className="size-1.5 rounded-full bg-[var(--mark)]" /> Human step: {step.human}
              </div>
            )}
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between text-xs font-semibold text-neutral-700">
              <span>Agent activity</span>
              <span className="font-normal text-neutral-400">computed live</span>
            </div>
            <div className="space-y-1 rounded-lg bg-neutral-950 p-3 font-mono text-[11px] leading-relaxed text-neutral-200">
              {step.log.length === 0 && <div className="text-neutral-500">—</div>}
              {step.log.map((l, k) => (
                <div key={k} className={l.includes("✗") || l.startsWith("ESCALATED") ? "text-rose-300" : l.includes("✓") ? "text-emerald-300" : ""}>
                  <span className="text-neutral-500">›</span> {l}
                </div>
              ))}
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between text-xs font-semibold text-neutral-700">
              <span>Documentation</span>
              <span className="font-normal text-neutral-500">
                {verified}/{checklist.length} verified
              </span>
            </div>
            <ul className="divide-y divide-neutral-100 rounded-lg border border-neutral-200">
              {checklist.map((r) => (
                <li key={r.doc} className="flex items-center justify-between gap-2 px-2.5 py-1.5 text-xs">
                  <span className="truncate text-neutral-700">{r.name}</span>
                  <StatusPill s={step.status[r.doc]} />
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Screen */}
        <div className="min-w-0 bg-neutral-50 p-3 sm:p-4">
          <div className="h-[520px]">
            {step.screen.kind === "cc" && <ClaimCenter tab={step.screen.tab} step={step} checklist={checklist} variant={variant} decideBy={deadlines.decideBy} />}
            {step.screen.kind === "console" && <AgentConsole checklist={checklist} />}
            {step.screen.kind === "phone" && <Phone thread={step.screen.thread} />}
            {step.screen.kind === "email" && <Email step={step} />}
          </div>
          <div className="mt-2 text-center text-[11px] text-neutral-400">Use the ← and → keys to step through. All names and figures are fictional.</div>
        </div>
      </div>
    </div>
  );
}
