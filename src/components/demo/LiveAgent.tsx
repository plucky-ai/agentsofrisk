"use client";

import { useEffect, useRef, useState } from "react";
import type { ModelStep, ToolStep } from "@/lib/agent/agent";
import { CHECKLIST, CLAIM_CLOCK, initialState, type ClaimState } from "@/lib/agent/state";
import { INBOX } from "@/lib/claims/inbox";
import { FACTS } from "@/lib/claims/scenario";
import type { Check } from "@/lib/claims/types";
import { StatusPill, usd } from "./ui";

type Health = { gateway_configured: boolean; prism_configured: boolean; model: string; agent_id: string };
type TurnEvent = { type: "model"; step: ModelStep } | { type: "tool"; step: ToolStep };
type Turn = {
  id: number;
  label: string;
  /** What goes into the conversation history for later turns. */
  content: string;
  events: TurnEvent[];
  reply?: string;
  error?: string;
  guard?: string | null;
  meta?: string;
};

const READY_QUESTION = "Is this file ready for a settlement decision? If it is, propose the settlement.";
const CHANNEL = { sms: "SMS", email: "Email", records_request: "Records request", vendor_order: "Vendor order" } as const;

export function LiveAgent() {
  const [health, setHealth] = useState<Health | null>(null);
  const [healthError, setHealthError] = useState(false);
  const [claim, setClaim] = useState<ClaimState>(initialState);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [busy, setBusy] = useState(false);
  const [docId, setDocId] = useState(INBOX[0].id);
  const [docText, setDocText] = useState(INBOX[0].text);
  const [question, setQuestion] = useState("");
  const session = useRef<string | null>(null);
  const log = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch("/api/chat")
      .then((r) => r.json())
      .then(setHealth)
      .catch(() => setHealthError(true));
  }, []);

  useEffect(() => {
    log.current?.scrollTo({ top: log.current.scrollHeight, behavior: "smooth" });
  }, [turns]);

  const selected = INBOX.find((d) => d.id === docId)!;
  const edited = docText !== selected.text;
  const live = !!health?.gateway_configured;

  function pick(id: string) {
    setDocId(id);
    setDocText(INBOX.find((d) => d.id === id)!.text);
  }

  function reset() {
    session.current = null;
    setClaim(initialState());
    setTurns([]);
  }

  async function send(label: string, content: string, document?: { text: string; from: string }) {
    if (busy) return;
    session.current ??= `demo-${crypto.randomUUID()}`;
    const id = Date.now();
    const history = turns.filter((t) => t.reply).flatMap((t) => [{ role: "user", content: t.content }, { role: "assistant", content: t.reply! }]);
    const patch = (fn: (t: Turn) => Turn) => setTurns((all) => all.map((t) => (t.id === id ? fn(t) : t)));
    setTurns((all) => [...all, { id, label, content, events: [] }]);
    setBusy(true);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/x-ndjson" },
        body: JSON.stringify({ messages: [...history, { role: "user", content }], document, state: claim, session_id: session.current, source: "demo-page" }),
      });
      if (!res.ok || !res.body) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.error ?? `Request failed (${res.status})`);
      }
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = "";
      let finished = false;
      for (;;) {
        const { value, done } = await reader.read();
        buffer += value ?? "";
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines.filter(Boolean)) {
          const e = JSON.parse(line);
          if (e.type === "model" || e.type === "tool") patch((t) => ({ ...t, events: [...t.events, e] }));
          if (e.type === "error") throw new Error(e.error);
          if (e.type === "done") {
            finished = true;
            setClaim(e.state);
            patch((t) => ({ ...t, reply: e.reply, guard: e.guard, meta: `${e.model} · ${(e.latency_ms / 1000).toFixed(1)}s · ${e.usage.inputTokens + e.usage.outputTokens} tokens` }));
          }
        }
        if (done) break;
      }
      if (!finished) throw new Error("The connection closed before the agent finished. Nothing was changed.");
    } catch (err) {
      patch((t) => ({ ...t, error: err instanceof Error ? err.message : String(err) }));
    } finally {
      setBusy(false);
    }
  }

  const verified = CHECKLIST.filter((r) => claim.status[r.doc] === "verified").length;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 px-4 py-3">
        <div className="text-sm font-semibold text-slate-900">Claim {FACTS.claimNumber} · total-loss auto · Texas</div>
        <div className="ml-auto flex flex-wrap items-center gap-2 text-[11px]">
          {health && (
            <>
              <Badge ok={live}>{live ? `Live · ${health.model}` : "Model not connected"}</Badge>
              <Badge ok={health.prism_configured}>{health.prism_configured ? `PRISM tracing on · ${health.agent_id}` : "PRISM tracing off"}</Badge>
            </>
          )}
          <button onClick={reset} disabled={busy} className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40">
            Reset claim
          </button>
        </div>
      </div>

      {health && !live && (
        <div className="border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-900">
          The live agent needs <code className="font-mono text-xs">VERCEL_AI_GATEWAY_KEY</code> set on the server. Nothing here is simulated, so sending is turned off until it is. The scripted walkthrough below runs without it.
        </div>
      )}
      {healthError && <div className="border-b border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-800">Could not reach /api/chat to check the agent. Reload to try again.</div>}

      <div className="grid lg:grid-cols-[270px_minmax(0,1fr)_290px]">
        {/* Inbox */}
        <div className="border-b border-slate-200 p-3 lg:border-r lg:border-b-0">
          <Label>Inbound documents</Label>
          <ul className="mt-2 space-y-1.5">
            {INBOX.map((d) => (
              <li key={d.id}>
                <button
                  onClick={() => pick(d.id)}
                  className={`w-full rounded-lg border px-2.5 py-2 text-left ${d.id === docId ? "border-indigo-300 bg-indigo-50/60" : "border-slate-200 hover:bg-slate-50"}`}
                >
                  <div className="text-xs font-semibold text-slate-900">{d.label}</div>
                  <div className="mt-0.5 text-[11px] leading-snug text-slate-500">Should end: {d.expect}</div>
                </button>
              </li>
            ))}
          </ul>
        </div>

        {/* Document + run log */}
        <div className="min-w-0 border-b border-slate-200 p-3 lg:border-r lg:border-b-0">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <Label>{selected.label}</Label>
            <span className="text-[11px] text-slate-500">From: {selected.from}</span>
          </div>
          <textarea
            value={docText}
            onChange={(e) => setDocText(e.target.value)}
            spellCheck={false}
            aria-label="Document text sent to the agent"
            className="mt-2 h-44 w-full resize-y rounded-lg border border-slate-200 bg-slate-50 p-2.5 font-mono text-[11px] leading-relaxed text-slate-800 focus:border-indigo-400 focus:outline-none"
          />
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <button
              onClick={() => send(`Document: ${selected.label}${edited ? " (edited)" : ""}`, `A new document arrived for this claim: "${selected.label}". Process it.`, { text: docText, from: selected.from })}
              disabled={busy || !live || !docText.trim()}
              className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-40"
            >
              {busy ? "Agent working…" : "Send to agent"}
            </button>
            <button onClick={() => send("Adjuster: is the file ready?", READY_QUESTION)} disabled={busy || !live} className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-40">
              Ask if the file is ready
            </button>
            <span className="text-[11px] text-slate-500">{edited ? "Edited text will be sent." : "Edit the text to try to break it: change the VIN, an amount or a date."}</span>
          </div>

          <div ref={log} className="mt-3 h-[380px] space-y-3 overflow-y-auto rounded-lg bg-slate-950 p-3 text-[12px] text-slate-200">
            {turns.length === 0 && <div className="text-slate-500">Each model call and tool call will appear here as it happens.</div>}
            {turns.map((t) => (
              <div key={t.id}>
                <div className="font-semibold text-sky-300">▸ {t.label}</div>
                <div className="mt-1 space-y-1 border-l border-slate-700 pl-3">
                  {t.events.map((e, k) => (e.type === "model" ? <ModelRow key={k} s={e.step} /> : <ToolRow key={k} s={e.step} />))}
                  {!t.reply && !t.error && <div className="animate-pulse text-slate-500">waiting for the model…</div>}
                  {t.guard && <div className="text-amber-300">Guard triggered: {t.guard}</div>}
                  {t.reply && <div className="mt-1.5 rounded-md bg-slate-800 p-2 font-sans leading-relaxed whitespace-pre-wrap text-slate-100">{t.reply}</div>}
                  {t.error && <div className="rounded-md bg-rose-950 p-2 text-rose-200">{t.error}</div>}
                  {t.meta && <div className="text-[10px] text-slate-500">{t.meta}</div>}
                </div>
              </div>
            ))}
          </div>

          <form
            className="mt-2 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (!question.trim()) return;
              send(`Question: ${question.trim()}`, question.trim());
              setQuestion("");
            }}
          >
            <input
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              maxLength={1000}
              placeholder="Ask about this claim, e.g. What is still outstanding and why is it required?"
              aria-label="Question for the agent"
              className="min-w-0 flex-1 rounded-lg border border-slate-200 px-3 py-1.5 text-sm focus:border-indigo-400 focus:outline-none"
            />
            <button disabled={busy || !live || !question.trim()} className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white disabled:opacity-40">
              Ask
            </button>
          </form>
        </div>

        {/* Claim file */}
        <div className="space-y-4 p-3">
          <div>
            <div className="flex items-baseline justify-between">
              <Label>Documentation</Label>
              <span className="text-[11px] text-slate-500">
                {verified}/{CHECKLIST.length} verified
              </span>
            </div>
            <ul className="mt-2 divide-y divide-slate-100 rounded-lg border border-slate-200">
              {CHECKLIST.map((r) => (
                <li key={r.doc} className="flex items-center justify-between gap-2 px-2.5 py-1.5 text-xs" title={`${r.reason} (${r.source})`}>
                  <span className="truncate text-slate-700">{r.name}</span>
                  <StatusPill s={claim.status[r.doc] ?? "missing"} />
                </li>
              ))}
            </ul>
            <div className="mt-1 text-[10px] text-slate-400">Status changes only when the validator passes a document. Claim clock: {CLAIM_CLOCK}.</div>
          </div>

          <div>
            <Label>Follow-ups queued</Label>
            {claim.outbox.length === 0 && <Empty>None</Empty>}
            {claim.outbox.map((o) => (
              <div key={o.doc} className="mt-2 rounded-lg border border-slate-200 p-2 text-[11px]">
                <div className="font-semibold text-slate-800">
                  To {o.to} · {CHANNEL[o.channel]}
                </div>
                <div className="mt-1 leading-relaxed text-slate-600">{o.message}</div>
              </div>
            ))}
          </div>

          <div>
            <Label>Adjuster activities</Label>
            {claim.activities.length === 0 && <Empty>None</Empty>}
            {claim.activities.map((a, k) => (
              <div key={k} className={`mt-2 rounded-lg border p-2 text-[11px] ${a.kind === "escalation" ? "border-rose-200 bg-rose-50" : "border-emerald-200 bg-emerald-50"}`}>
                <div className="font-semibold text-slate-900">
                  {a.kind === "escalation" ? "Escalation" : "Ready"} → {a.assignedTo}
                </div>
                <div className="mt-0.5 font-medium text-slate-800">{a.subject}</div>
                <div className="mt-1 leading-relaxed text-slate-600">{a.detail}</div>
              </div>
            ))}
          </div>

          {claim.settlement && (
            <div>
              <Label>Proposed settlement</Label>
              <dl className="mt-2 space-y-1 rounded-lg border border-slate-200 p-2.5 text-xs">
                <Row k="Actual cash value" v={usd(claim.settlement.acv)} />
                <Row k="Deductible" v={`−${usd(claim.settlement.deductible)}`} />
                <Row k="Net" v={usd(claim.settlement.net)} />
                <Row k="To lender" v={usd(claim.settlement.toLender)} />
                <Row k="To insured" v={usd(claim.settlement.toInsured)} />
              </dl>
              <div className="mt-1 text-[10px] text-slate-400">Computed by code from verified documents. Not paid until a licensed adjuster approves.</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function ModelRow({ s }: { s: ModelStep }) {
  return (
    <div className="font-mono text-[11px] text-slate-400">
      model call {s.step} · {s.inputTokens}→{s.outputTokens} tokens · {(s.ms / 1000).toFixed(1)}s{s.toolCalls.length ? ` · asked for ${s.toolCalls.join(", ")}` : " · final answer"}
    </div>
  );
}

function ToolRow({ s }: { s: ToolStep }) {
  const out = (s.output ?? {}) as { accepted?: boolean; status?: string; error?: string; checks?: Check[]; grounding?: Check[]; ready?: boolean; queued?: boolean; escalated?: boolean; outstanding?: string[] };
  const checks = out.checks ?? out.grounding ?? [];
  const bad = s.status === "error" || out.accepted === false || out.status === "rejected" || out.queued === false;
  const summary =
    s.tool === "submit_extraction"
      ? out.accepted === false
        ? "not accepted"
        : `${(s.input as { doc?: string }).doc}: ${out.status}`
      : s.tool === "propose_settlement"
        ? out.ready
          ? "proposal created for adjuster"
          : `not ready, ${out.outstanding?.length ?? 0} outstanding`
        : s.tool === "queue_follow_up"
          ? out.queued
            ? "queued"
            : "refused"
          : s.tool === "escalate_to_adjuster"
            ? "escalated"
            : "read";
  return (
    <details className="font-mono text-[11px]">
      <summary className={`cursor-pointer ${bad ? "text-rose-300" : "text-emerald-300"}`}>
        tool {s.tool} → {summary}
      </summary>
      {out.error && <div className="mt-1 text-rose-300">{out.error}</div>}
      {checks.map((c) => (
        <div key={c.label} className={c.ok ? "text-emerald-300" : "text-rose-300"}>
          {c.ok ? "✓" : "✗"} {c.label}
          {c.detail ? <span className="text-slate-500"> ({c.detail})</span> : null}
        </div>
      ))}
      <pre className="mt-1 max-h-40 overflow-auto rounded bg-slate-900 p-2 text-[10px] whitespace-pre-wrap text-slate-400">{JSON.stringify({ input: s.input, output: s.output }, null, 1)}</pre>
    </details>
  );
}

const Label = ({ children }: { children: React.ReactNode }) => <div className="text-xs font-semibold text-slate-700">{children}</div>;
const Empty = ({ children }: { children: React.ReactNode }) => <div className="mt-1 text-[11px] text-slate-400">{children}</div>;
const Badge = ({ ok, children }: { ok: boolean; children: React.ReactNode }) => (
  <span className={`rounded-full px-2 py-0.5 font-medium ring-1 ring-inset ${ok ? "bg-emerald-50 text-emerald-800 ring-emerald-200" : "bg-slate-100 text-slate-600 ring-slate-200"}`}>{children}</span>
);
const Row = ({ k, v }: { k: string; v: string }) => (
  <div className="flex justify-between gap-2">
    <dt className="text-slate-500">{k}</dt>
    <dd className="font-medium text-slate-900 tabular-nums">{v}</dd>
  </div>
);
