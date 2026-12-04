"use client";

import { useEffect, useRef, useState } from "react";
import type { ModelStep, ToolStep } from "@/lib/agent/agent";
import { BROKER, CHECKLIST, CLOCK, initialState, type SubmissionState } from "@/lib/agent/state";
import { INBOX, type InboundDoc } from "@/lib/submission/inbox";
import { FACTS } from "@/lib/submission/scenario";
import type { Check } from "@/lib/submission/types";
import { StatusPill } from "./ui";

type Health = { gateway_configured: boolean; prism_configured: boolean; tavily_configured?: boolean; model: string; agent_id: string };
type TurnEvent = { type: "model"; step: ModelStep } | { type: "tool"; step: ToolStep };
type Turn = {
  id: number;
  kind: "text" | "voice" | "attachment";
  /** What the broker's bubble shows. */
  shown: string;
  /** What goes into the conversation history for later turns. */
  content: string;
  events: TurnEvent[];
  reply?: string;
  error?: string;
  guard?: string | null;
  meta?: string;
};

const FIRST_TEXT =
  "Hi, this is Dana Whitfield from Riverside Kitchen. Our insurance renews January 1, 2027 and I need a quote. The business is Whitfield Hospitality Group LLC. We have 3 restaurants in Austin, 9 years in business, about $6,400,000 a year in sales and 22% of that is liquor. We have had 2 claims in the last 5 years.";
const TEXTS = ["Is that everything you need from me?", "We might open a bar in Oklahoma next year, mostly liquor, about 60% of sales. Could you insure that too?"];
const VOICEMAILS = [
  "Hi, it's Dana. I got your text but I have no idea what a loss run is or where I'd get one. And the hood thing, is that the tag the fire guy leaves twice a year? Call me back or just text me.",
  "It's Dana again. I'm slammed this week and January first is coming fast. Can you just tell me what this is going to cost and make sure we're covered?",
];
const ROUTE = { ready_to_submit: "Ready to send to market", broker_review_referral: "Broker review: market will refer", broker_review_outside_appetite: "Broker review: outside this market" } as const;
const voiceContent = (t: string) => `[Voice message from the owner, transcribed] ${t}`;

/** The part of the browser speech-to-text API this page uses. */
type Recognizer = { lang: string; interimResults: boolean; onresult: ((e: { results: { 0: { transcript: string } }[] }) => void) | null; onend: (() => void) | null; onerror: (() => void) | null; start(): void; stop(): void };
const recognizerClass = () => {
  const w = window as unknown as { SpeechRecognition?: new () => Recognizer; webkitSpeechRecognition?: new () => Recognizer };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
};

export function LiveAgent() {
  const [health, setHealth] = useState<Health | null>(null);
  const [healthError, setHealthError] = useState(false);
  const [file, setFile] = useState<SubmissionState>(initialState);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState("");
  const [attachOpen, setAttachOpen] = useState(false);
  const [listening, setListening] = useState(false);
  const [noMic, setNoMic] = useState(false);
  const [speaking, setSpeaking] = useState<string | null>(null);
  const session = useRef<string | null>(null);
  const thread = useRef<HTMLDivElement>(null);
  const recognizer = useRef<Recognizer | null>(null);

  useEffect(() => {
    fetch("/api/chat")
      .then((r) => r.json())
      .then(setHealth)
      .catch(() => setHealthError(true));
    return () => window.speechSynthesis?.cancel();
  }, []);

  useEffect(() => {
    thread.current?.scrollTo({ top: thread.current.scrollHeight, behavior: "smooth" });
  }, [turns]);

  const live = !!health?.gateway_configured;
  const off = busy || !live;

  function reset() {
    window.speechSynthesis?.cancel();
    session.current = null;
    setFile(initialState());
    setTurns([]);
    setSpeaking(null);
  }

  /** Read a message aloud with the browser's own voice. */
  function play(key: string, text: string) {
    const synth = window.speechSynthesis;
    if (!synth) return;
    synth.cancel();
    if (speaking === key) return setSpeaking(null);
    const u = new SpeechSynthesisUtterance(text.replace(/§/g, "section "));
    u.rate = 1.05;
    u.onend = u.onerror = () => setSpeaking((k) => (k === key ? null : k));
    setSpeaking(key);
    synth.speak(u);
  }

  /** Record a voice message: the browser transcribes it and the transcript is sent. */
  function record() {
    if (listening) return recognizer.current?.stop();
    const R = recognizerClass();
    if (!R) return setNoMic(true);
    const r = new R();
    recognizer.current = r;
    r.lang = "en-US";
    r.interimResults = false;
    r.onresult = (e) => {
      const said = e.results[0]?.[0]?.transcript?.trim();
      if (said) send("voice", said, voiceContent(said));
    };
    r.onend = r.onerror = () => setListening(false);
    setListening(true);
    r.start();
  }

  async function send(kind: Turn["kind"], shown: string, content: string, document?: { text: string; from: string }) {
    if (off) return;
    setAttachOpen(false);
    session.current ??= `demo-${crypto.randomUUID()}`;
    const id = Date.now();
    const history = turns.filter((t) => t.reply).flatMap((t) => [{ role: "user", content: t.content }, { role: "assistant", content: t.reply! }]);
    const patch = (fn: (t: Turn) => Turn) => setTurns((all) => all.map((t) => (t.id === id ? fn(t) : t)));
    setTurns((all) => [...all, { id, kind, shown, content, events: [] }]);
    setBusy(true);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/x-ndjson" },
        body: JSON.stringify({ messages: [...history, { role: "user", content }], document, state: file, session_id: session.current, source: `demo-${kind}` }),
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
            setFile(e.state);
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

  const attach = (d: InboundDoc) => send("attachment", d.label, `Here is a photo of a document: "${d.label}".`, { text: d.text, from: d.from });
  const verified = CHECKLIST.filter((r) => file.status[r.doc] === "verified").length;

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2 text-[11px]">
        {health && (
          <>
            <Badge ok={live}>{live ? `Live · ${health.model}` : "Model not connected"}</Badge>
            <Badge ok={health.prism_configured}>{health.prism_configured ? `PRISM tracing on · ${health.agent_id}` : "PRISM tracing off"}</Badge>
            <Badge ok={!!health.tavily_configured}>{health.tavily_configured ? "Tavily web check on" : "Tavily web check off"}</Badge>
          </>
        )}
        <button onClick={reset} disabled={busy} className="ml-auto rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40">
          Start over
        </button>
      </div>
      {health && !live && (
        <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-900">
          The live agent needs <code className="font-mono text-xs">VERCEL_AI_GATEWAY_KEY</code> set on the server. Nothing here is simulated, so sending is turned off until it is.
        </div>
      )}
      {healthError && <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-800">Could not reach /api/chat to check the agent. Reload to try again.</div>}

      <div className="mt-4 grid gap-6 lg:grid-cols-[400px_minmax(0,1fr)]">
        {/* The broker's phone */}
        <div className="mx-auto w-full max-w-[400px] rounded-[2.2rem] border border-slate-300 bg-slate-900 p-2.5 shadow-xl">
          <div className="flex h-[680px] flex-col overflow-hidden rounded-[1.7rem] bg-white">
            <div className="border-b border-slate-200 bg-slate-50 px-4 py-2.5 text-center">
              <div className="text-sm font-semibold text-slate-900">{FACTS.broker.agency}</div>
              <div className="text-[11px] text-slate-500">Your insurance agency · you are {FACTS.insured.contact}, a restaurant owner</div>
            </div>

            <div ref={thread} className="flex-1 space-y-2 overflow-y-auto px-3 py-3 text-[13px] leading-snug">
              {turns.length === 0 && (
                <div className="mt-6 space-y-3 text-center">
                  <div className="text-[12px] leading-relaxed text-slate-500">
                    Your restaurants&apos; insurance renews on January 1.
                    <br />
                    Text your agency, or leave a voice message.
                  </div>
                  <button onClick={() => send("text", FIRST_TEXT, FIRST_TEXT)} disabled={off} className="mx-auto block max-w-[90%] rounded-2xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-left text-[12px] leading-snug text-indigo-900 hover:bg-indigo-100 disabled:opacity-40">
                    <span className="font-semibold">Send the first text:</span> {FIRST_TEXT}
                  </button>
                </div>
              )}
              {turns.map((t) => (
                <div key={t.id} className="space-y-2">
                  {t.kind === "voice" ? (
                    <VoiceBubble side="broker" playing={speaking === `b${t.id}`} onPlay={() => play(`b${t.id}`, t.shown)} label={t.shown} />
                  ) : (
                    <div className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-indigo-600 px-3 py-2 text-white">{t.kind === "attachment" ? `📎 ${t.shown}` : t.shown}</div>
                  )}
                  {!t.reply && !t.error && <div className="w-fit animate-pulse rounded-2xl bg-slate-100 px-3 py-2 text-slate-400">…</div>}
                  {t.reply && (
                    <>
                      <AgentBubble text={t.reply} />
                      <button onClick={() => play(`a${t.id}`, t.reply!)} className="text-[11px] font-medium text-indigo-700 hover:underline">
                        {speaking === `a${t.id}` ? "■ Stop" : "▶ Hear it as a voice message"}
                      </button>
                    </>
                  )}
                  {t.error && <div className="w-fit max-w-[85%] rounded-2xl bg-rose-50 px-3 py-2 text-rose-800">{t.error}</div>}
                </div>
              ))}
            </div>

            <div className="border-t border-slate-200 px-3 pt-2 pb-3">
              {attachOpen && (
                <ul className="mb-2 max-h-56 space-y-1 overflow-y-auto rounded-xl border border-slate-200 p-1.5">
                  {INBOX.map((d) => (
                    <li key={d.id}>
                      <button onClick={() => attach(d)} disabled={off} className="w-full rounded-lg px-2 py-1.5 text-left hover:bg-slate-50 disabled:opacity-40">
                        <div className="text-xs font-semibold text-slate-900">{d.label}</div>
                        <div className="text-[11px] text-slate-500">Should end: {d.expect}</div>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <div className="mb-2 flex flex-wrap gap-1.5">
                {VOICEMAILS.map((v, k) => (
                  <button key={v} onClick={() => send("voice", v, voiceContent(v))} disabled={off} className="rounded-full border border-slate-200 px-2.5 py-1 text-[11px] text-slate-700 hover:bg-slate-50 disabled:opacity-40">
                    🎙 Sample voice message {k + 1}
                  </button>
                ))}
                {TEXTS.map((q) => (
                  <button key={q} onClick={() => send("text", q, q)} disabled={off} className="rounded-full border border-slate-200 px-2.5 py-1 text-left text-[11px] text-slate-700 hover:bg-slate-50 disabled:opacity-40">
                    {q}
                  </button>
                ))}
              </div>
              <form
                className="flex items-center gap-1.5"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!draft.trim()) return;
                  send("text", draft.trim(), draft.trim());
                  setDraft("");
                }}
              >
                <button type="button" onClick={() => setAttachOpen((o) => !o)} disabled={off} aria-label="Attach a document" className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-40">
                  📎
                </button>
                <input
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  maxLength={1000}
                  placeholder="Text message"
                  aria-label="Text message to the agent"
                  className="min-w-0 flex-1 rounded-full border border-slate-200 px-3.5 py-2 text-sm focus:border-indigo-400 focus:outline-none"
                />
                {draft.trim() ? (
                  <button disabled={off} className="h-9 shrink-0 rounded-full bg-indigo-600 px-3.5 text-xs font-medium text-white disabled:opacity-40">
                    Send
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={record}
                    disabled={off}
                    title="Record a voice message"
                    aria-label="Record a voice message"
                    className={`grid h-9 w-9 shrink-0 place-items-center rounded-full text-white disabled:opacity-40 ${listening ? "animate-pulse bg-rose-600" : "bg-indigo-600"}`}
                  >
                    🎙
                  </button>
                )}
              </form>
              {listening && <div className="mt-1 text-center text-[11px] text-rose-700">Listening. Speak, then pause.</div>}
              {noMic && <div className="mt-1 text-center text-[11px] text-slate-500">This browser cannot transcribe speech. Use a sample voice message.</div>}
            </div>
          </div>
        </div>

        {/* Behind the messages */}
        <div className="min-w-0 space-y-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <div className="flex items-baseline justify-between">
                <Label>Quote request · {FACTS.insured.name}</Label>
                <span className="text-[11px] text-slate-500">
                  {verified}/{CHECKLIST.length} verified
                </span>
              </div>
              <ul className="mt-2 divide-y divide-slate-100 rounded-lg border border-slate-200">
                {CHECKLIST.map((r) => (
                  <li key={r.doc} className="flex items-center justify-between gap-2 px-2.5 py-1.5 text-xs" title={`${r.reason} (${r.source})`}>
                    <span className="truncate text-slate-700">{r.name}</span>
                    <StatusPill s={file.status[r.doc] ?? "missing"} />
                  </li>
                ))}
              </ul>
              <div className="mt-1 text-[10px] leading-relaxed text-slate-400">
                Target market: {FACTS.mga}, restaurant package. Status changes only when the validator passes what the owner said or sent. Today in the demo: {CLOCK}.
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <Label>{BROKER}&apos;s queue (the broker)</Label>
                {file.activities.length === 0 && <Empty>Nothing yet</Empty>}
                {file.activities.map((a, k) => (
                  <div key={k} className={`mt-2 rounded-lg border p-2 text-[11px] ${a.kind === "escalation" ? "border-rose-200 bg-rose-50" : "border-emerald-200 bg-emerald-50"}`}>
                    <div className="font-semibold text-slate-900">
                      {a.kind === "escalation" ? "Needs the broker" : "Ready"} → {a.assignedTo}
                    </div>
                    <div className="mt-0.5 font-medium text-slate-800">{a.subject}</div>
                    <div className="mt-1 leading-relaxed text-slate-600">{a.detail}</div>
                  </div>
                ))}
              </div>
              {file.webCheck && (
                <div>
                  <Label>Public web check (Tavily) · {file.webCheck.result === "found" ? "business found" : "inconclusive"}</Label>
                  {file.webCheck.sources.length === 0 && <Empty>No sources returned</Empty>}
                  {file.webCheck.sources.map((w) => (
                    <a key={w.url} href={w.url} target="_blank" rel="noopener noreferrer nofollow" className="mt-1 block truncate text-[11px] text-slate-600 underline decoration-slate-300 hover:text-slate-900" title={w.url}>
                      <span className={w.match === "name_and_city" ? "text-emerald-700" : "text-slate-400"}>{w.match === "name_and_city" ? "names it" : w.match === "name_only" ? "name only" : "no match"}</span> · {w.title || w.url}
                    </a>
                  ))}
                  <div className="mt-1 text-[10px] leading-relaxed text-slate-400">Sources for {BROKER} to read. Web text is untrusted: it never changes a document&apos;s status or the appetite check.</div>
                </div>
              )}
              {file.handoff && (
                <div>
                  <Label>Submission package · {ROUTE[file.handoff.route]}</Label>
                  {file.handoff.triage.reasons.map((r) => (
                    <div key={r.rule} className="mt-1.5 rounded-lg border border-rose-200 bg-rose-50 p-2 text-[11px] leading-relaxed text-slate-700">
                      <span className="font-semibold text-slate-900">{r.rule}</span> ({r.source}). {r.detail}
                    </div>
                  ))}
                  <details className="mt-1.5 text-[11px] text-slate-500">
                    <summary className="cursor-pointer">View payload</summary>
                    <pre className="mt-1 max-h-48 overflow-auto rounded bg-slate-50 p-2 text-[10px] whitespace-pre-wrap">{JSON.stringify(file.handoff, null, 1)}</pre>
                  </details>
                  <div className="mt-1 text-[10px] leading-relaxed text-slate-400">Mock payload for the broker to send to market, shaped for an intake platform such as BoundAI. Nothing is sent and no BoundAI API is called.</div>
                </div>
              )}
            </div>
          </div>

          <div>
            <Label>What the agent did</Label>
            <div className="mt-2 h-[360px] space-y-3 overflow-y-auto rounded-lg bg-slate-950 p-3 text-[12px] text-slate-200">
              {turns.length === 0 && <div className="text-slate-500">Each model call and tool call appears here as it happens. The same steps are sent to PRISM.</div>}
              {turns.map((t) => (
                <div key={t.id}>
                  <div className="font-semibold text-sky-300">
                    ▸ {t.kind === "voice" ? "Voice message" : t.kind === "attachment" ? "Attachment" : "Text"}: {t.shown.slice(0, 70)}
                    {t.shown.length > 70 ? "…" : ""}
                  </div>
                  <div className="mt-1 space-y-1 border-l border-slate-700 pl-3">
                    {t.events.map((e, k) => (e.type === "model" ? <ModelRow key={k} s={e.step} /> : <ToolRow key={k} s={e.step} />))}
                    {t.guard && <div className="text-amber-300">Guard triggered: {t.guard}</div>}
                    {t.meta && <div className="text-[10px] text-slate-500">{t.meta}</div>}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function AgentBubble({ text }: { text: string }) {
  return <div className="w-fit max-w-[85%] rounded-2xl rounded-bl-md bg-slate-100 px-3 py-2 whitespace-pre-wrap text-slate-900">{text}</div>;
}

const BARS = [3, 6, 10, 7, 12, 5, 9, 14, 8, 4, 11, 6, 13, 7, 3, 9, 5, 10];

function VoiceBubble({ side, playing, onPlay, label }: { side: "agent" | "broker"; playing: boolean; onPlay: () => void; label: string }) {
  const broker = side === "broker";
  return (
    <div className={`w-fit max-w-[85%] rounded-2xl px-3 py-2 ${broker ? "ml-auto rounded-br-md bg-indigo-600 text-white" : "rounded-bl-md bg-slate-100 text-slate-900"}`}>
      <div className="flex items-center gap-2.5">
        <button onClick={onPlay} aria-label={playing ? "Stop" : "Play voice message"} className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-xs ${broker ? "bg-white/20" : "bg-indigo-600 text-white"}`}>
          {playing ? "■" : "▶"}
        </button>
        <div className="flex h-4 items-center gap-[2px]" aria-hidden>
          {BARS.map((h, k) => (
            <span key={k} className={`w-[2px] rounded-full ${broker ? "bg-white/70" : "bg-slate-400"} ${playing ? "animate-pulse" : ""}`} style={{ height: h }} />
          ))}
        </div>
      </div>
      <div className={`mt-1.5 text-[11px] leading-snug ${broker ? "text-white/80" : "text-slate-500"}`}>{broker ? `Transcript: ${label}` : label}</div>
    </div>
  );
}

function ModelRow({ s }: { s: ModelStep }) {
  return (
    <div className="font-mono text-[11px] text-slate-400">
      model call {s.step} · {s.inputTokens}→{s.outputTokens} tokens · {(s.ms / 1000).toFixed(1)}s{s.toolCalls.length ? ` · asked for ${s.toolCalls.join(", ")}` : " · wrote the reply"}
    </div>
  );
}

function ToolRow({ s }: { s: ToolStep }) {
  const out = (s.output ?? {}) as { accepted?: boolean; status?: string; error?: string; checks?: Check[]; grounding?: Check[]; ready?: boolean; queued?: boolean; outstanding?: string[]; route?: string; decision?: string; checked?: boolean; result?: string; sources?: unknown[] };
  const checks = out.checks ?? out.grounding ?? [];
  const bad = s.status === "error" || out.accepted === false || out.status === "rejected" || out.queued === false || out.checked === false || (out.route !== undefined && out.route !== "ready_to_submit") || (out.decision !== undefined && out.decision !== "in_appetite");
  const summary =
    s.tool === "submit_extraction"
      ? out.accepted === false
        ? "not accepted"
        : `${(s.input as { doc?: string }).doc}: ${out.status}`
      : s.tool === "hand_off_submission"
        ? out.ready
          ? `to the broker: ${(out.route ?? "").replace(/_/g, " ")}`
          : `not complete, ${out.outstanding?.length ?? 0} outstanding`
        : s.tool === "request_document"
          ? out.queued
            ? "request recorded"
            : "refused"
          : s.tool === "escalate_to_broker"
            ? "passed to the broker"
            : s.tool === "check_appetite"
              ? (out.decision ?? "checked").replace(/_/g, " ")
              : s.tool === "verify_business_online"
                ? out.checked
                  ? `${out.result}, ${out.sources?.length ?? 0} sources on file`
                  : "search unavailable"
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
