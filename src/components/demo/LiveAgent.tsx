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
type Recognizer = { lang: string; interimResults: boolean; onresult: ((e: { results: { 0: { transcript: string } }[] }) => void) | null; onend: (() => void) | null; onerror: ((e: { error?: string }) => void) | null; start(): void; stop(): void };
const recognizerClass = () => {
  const w = window as unknown as { SpeechRecognition?: new () => Recognizer; webkitSpeechRecognition?: new () => Recognizer };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
};

/** Where a spoken exchange is: nothing happening, hearing the owner, the agent working, the agent talking, or a call waiting for the owner. */
type Phase = "idle" | "listening" | "thinking" | "speaking" | "paused";
const PHASE: Record<Phase, string> = { idle: "Talk to the agency", listening: "Listening. Speak, then pause.", thinking: "Checking the file…", speaking: "Speaking. Tap to interrupt.", paused: "Tap the orb to speak" };
type DebugTab = "steps" | "file" | "broker";

/**
 * The live agent as the owner meets it: one phone that flips between a text
 * thread and a spoken call, and beside it a debug panel that can be closed.
 * Both faces of the phone are the same conversation, sent to POST /api/chat.
 */
export function LiveAgent() {
  const [health, setHealth] = useState<Health | null>(null);
  const [healthError, setHealthError] = useState(false);
  const [file, setFile] = useState<SubmissionState>(initialState);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState("");
  const [attachOpen, setAttachOpen] = useState(false);
  const [mode, setMode] = useState<"text" | "talk">("text");
  const [phase, setPhase] = useState<Phase>("idle");
  const [inCall, setInCall] = useState(false);
  const [noMic, setNoMic] = useState(false);
  const [debugOpen, setDebugOpen] = useState(true);
  const [tab, setTab] = useState<DebugTab>("steps");
  const session = useRef<string | null>(null);
  const thread = useRef<HTMLDivElement>(null);
  const recognizer = useRef<Recognizer | null>(null);
  /** True while a call is on. A ref, because the listen-reply-listen loop runs in callbacks that outlive a render. */
  const call = useRef(false);
  /** The newest conversation, for those same callbacks. */
  const latest = useRef({ turns, file, busy });

  useEffect(() => {
    latest.current = { turns, file, busy };
  });

  useEffect(() => {
    fetch("/api/chat")
      .then((r) => r.json())
      .then(setHealth)
      .catch(() => setHealthError(true));
    return () => {
      call.current = false;
      recognizer.current?.stop();
      window.speechSynthesis?.cancel();
    };
  }, []);

  useEffect(() => {
    thread.current?.scrollTo({ top: thread.current.scrollHeight, behavior: "smooth" });
  }, [turns, mode]);

  const live = !!health?.gateway_configured;
  const off = busy || !live;

  /** Send one message from the owner. Resolves to the agent's reply, or null if there was none. */
  async function send(kind: Turn["kind"], shown: string, content: string, document?: { text: string; from: string }): Promise<string | null> {
    const now = latest.current;
    if (now.busy || !live) return null;
    now.busy = true;
    setAttachOpen(false);
    session.current ??= `demo-${crypto.randomUUID()}`;
    const id = Date.now();
    const history = now.turns.filter((t) => t.reply).flatMap((t) => [{ role: "user", content: t.content }, { role: "assistant", content: t.reply! }]);
    const patch = (fn: (t: Turn) => Turn) => setTurns((all) => all.map((t) => (t.id === id ? fn(t) : t)));
    setTurns((all) => [...all, { id, kind, shown, content, events: [] }]);
    setBusy(true);
    let reply: string | null = null;
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/x-ndjson" },
        body: JSON.stringify({ messages: [...history, { role: "user", content }], document, state: now.file, session_id: session.current, source: `demo-${kind}` }),
      });
      if (!res.ok || !res.body) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.error ?? `Request failed (${res.status})`);
      }
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = "";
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
            reply = e.reply;
            setFile(e.state);
            patch((t) => ({ ...t, reply: e.reply, guard: e.guard, meta: `${e.model} · ${(e.latency_ms / 1000).toFixed(1)}s · ${e.usage.inputTokens + e.usage.outputTokens} tokens` }));
          }
        }
        if (done) break;
      }
      if (reply === null) throw new Error("The connection closed before the agent finished. Nothing was changed.");
    } catch (err) {
      patch((t) => ({ ...t, error: err instanceof Error ? err.message : String(err) }));
    } finally {
      setBusy(false);
    }
    return reply;
  }

  /** Read the agent's reply aloud with the browser's own voice, then carry on. */
  function speak(text: string, then: () => void) {
    const synth = window.speechSynthesis;
    if (!synth) return then();
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text.replace(/§/g, "section "));
    u.rate = 1.05;
    u.onend = u.onerror = then;
    synth.speak(u);
  }

  /** One spoken exchange: send what the owner said, speak the answer, and on a call listen again. */
  async function say(text: string) {
    setPhase("thinking");
    const reply = await send("voice", text, voiceContent(text));
    if (!reply) return setPhase(call.current ? "paused" : "idle");
    setPhase("speaking");
    speak(reply, () => (call.current ? listen() : setPhase("idle")));
  }

  /** Hear the owner. The browser transcribes; the transcript is what the agent gets. */
  function listen() {
    const R = recognizerClass();
    if (!R) {
      setNoMic(true);
      return endCall();
    }
    let heard = "";
    const r = new R();
    recognizer.current = r;
    r.lang = "en-US";
    r.interimResults = false;
    r.onresult = (e) => {
      heard = e.results[0]?.[0]?.transcript?.trim() ?? "";
    };
    r.onerror = (e) => {
      if (e.error === "no-speech" || e.error === "aborted") return;
      setNoMic(true);
      endCall();
    };
    r.onend = () => {
      if (!call.current) return;
      if (heard) say(heard);
      else setPhase("paused");
    };
    setPhase("listening");
    try {
      r.start();
    } catch {
      setNoMic(true);
      endCall();
    }
  }

  function startCall() {
    if (off) return;
    setNoMic(false);
    call.current = true;
    setInCall(true);
    listen();
  }

  function endCall() {
    call.current = false;
    setInCall(false);
    recognizer.current?.stop();
    window.speechSynthesis?.cancel();
    setPhase((p) => (p === "thinking" ? p : "idle"));
  }

  /** The orb is the one control on a call: start, stop listening, interrupt, or speak again. */
  function tapOrb() {
    if (phase === "idle") startCall();
    else if (phase === "listening") recognizer.current?.stop();
    else if (phase === "speaking") window.speechSynthesis?.cancel();
    else if (phase === "paused") listen();
  }

  function flip(to: "text" | "talk") {
    if (to === "text") endCall();
    setMode(to);
  }

  function reset() {
    endCall();
    session.current = null;
    setFile(initialState());
    setTurns([]);
    setPhase("idle");
  }

  const attach = (d: InboundDoc) => send("attachment", d.label, `Here is a photo of a document: "${d.label}".`, { text: d.text, from: d.from });
  const verified = CHECKLIST.filter((r) => file.status[r.doc] === "verified").length;
  const last = turns[turns.length - 1];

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
        <div className="ml-auto flex gap-2">
          <button onClick={() => setDebugOpen((o) => !o)} aria-expanded={debugOpen} aria-controls="debug-panel" className={TOP_BUTTON}>
            {debugOpen ? "Hide debug" : "Show debug"}
          </button>
          <button onClick={reset} disabled={busy} className={TOP_BUTTON}>
            Start over
          </button>
        </div>
      </div>
      {health && !live && (
        <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-900">
          The live agent needs <code className="font-mono text-xs">VERCEL_AI_GATEWAY_KEY</code> set on the server. Nothing here is simulated, so sending is turned off until it is.
        </div>
      )}
      {healthError && <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-800">Could not reach /api/chat to check the agent. Reload to try again.</div>}

      <div className={`mt-4 grid grid-cols-1 gap-6 ${debugOpen ? "lg:grid-cols-[400px_minmax(0,1fr)]" : ""}`}>
        {/* The owner's phone */}
        <div className="mx-auto w-full max-w-[400px] rounded-[2.2rem] border border-slate-300 bg-slate-900 p-2.5 shadow-xl">
          <div className="flex h-[640px] flex-col overflow-hidden rounded-[1.7rem] bg-white">
            <div className="border-b border-slate-200 bg-slate-50 px-4 pt-2.5 pb-2 text-center">
              <div className="text-sm font-semibold text-slate-900">{FACTS.broker.agency}</div>
              <div className="text-[11px] text-slate-500">You are {FACTS.insured.contact}, a restaurant owner</div>
              <div role="tablist" aria-label="How to reach the agency" className="mx-auto mt-2 grid w-44 grid-cols-2 rounded-full bg-slate-200/70 p-0.5 text-xs font-medium">
                {(["text", "talk"] as const).map((m) => (
                  <button key={m} role="tab" aria-selected={mode === m} onClick={() => flip(m)} className={`rounded-full py-1 transition-colors ${mode === m ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-700"}`}>
                    {m === "text" ? "Text" : "Talk"}
                  </button>
                ))}
              </div>
            </div>

            {mode === "text" ? (
              <>
                <div ref={thread} className="flex-1 space-y-2 overflow-y-auto px-3 py-3 text-[13px] leading-snug">
                  {turns.length === 0 && (
                    <div className="mt-6 space-y-3 text-center">
                      <div className="text-[12px] leading-relaxed text-slate-500">
                        Your restaurants&apos; insurance renews on January 1.
                        <br />
                        Text your agency for a quote.
                      </div>
                      <button onClick={() => send("text", FIRST_TEXT, FIRST_TEXT)} disabled={off} className="mx-auto block max-w-[90%] rounded-2xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-left text-[12px] leading-snug text-indigo-900 hover:bg-indigo-100 disabled:opacity-40">
                        <span className="font-semibold">Send the first text:</span> {FIRST_TEXT}
                      </button>
                    </div>
                  )}
                  {turns.map((t) => (
                    <div key={t.id} className="space-y-2">
                      <div className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-indigo-600 px-3 py-2 text-white">
                        {t.kind === "attachment" ? "📎 " : t.kind === "voice" ? "🎙 " : ""}
                        {t.shown}
                      </div>
                      {!t.reply && !t.error && <div className="w-fit animate-pulse rounded-2xl bg-slate-100 px-3 py-2 text-slate-400">…</div>}
                      {t.reply && <div className="w-fit max-w-[85%] rounded-2xl rounded-bl-md bg-slate-100 px-3 py-2 whitespace-pre-wrap text-slate-900">{t.reply}</div>}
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
                  {turns.length > 0 && (
                    <div className="mb-2 flex gap-1.5 overflow-x-auto">
                      {TEXTS.map((q) => (
                        <button key={q} onClick={() => send("text", q, q)} disabled={off} className={CHIP}>
                          {q}
                        </button>
                      ))}
                    </div>
                  )}
                  <form
                    className="flex items-center gap-1.5"
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!draft.trim() || off) return;
                      send("text", draft.trim(), draft.trim());
                      setDraft("");
                    }}
                  >
                    <button type="button" onClick={() => setAttachOpen((o) => !o)} disabled={off} aria-label="Attach a document" aria-expanded={attachOpen} className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-40">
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
                    <button disabled={off || !draft.trim()} className="h-9 shrink-0 rounded-full bg-indigo-600 px-3.5 text-xs font-medium text-white disabled:opacity-40">
                      Send
                    </button>
                  </form>
                </div>
              </>
            ) : (
              <div className="flex flex-1 flex-col items-center overflow-y-auto px-5 pt-8 pb-4 text-center">
                <button onClick={tapOrb} disabled={!live || phase === "thinking" || (busy && phase === "idle")} aria-label={phase === "idle" ? "Start a call" : PHASE[phase]} className={`orb orb--${phase}`} />
                <div className="mt-5 text-sm font-medium text-slate-900" aria-live="polite">
                  {PHASE[phase]}
                </div>
                <button onClick={inCall ? endCall : startCall} disabled={!inCall && (off || phase !== "idle")} className={`mt-3 inline-flex h-10 items-center gap-2 rounded-full px-5 text-sm font-medium disabled:opacity-40 ${inCall ? "bg-rose-600 text-white" : "bg-slate-900 text-white hover:opacity-80"}`}>
                  <span aria-hidden>📞</span> {inCall ? "End call" : "Start a call"}
                </button>
                {noMic && <div className="mt-3 text-[11px] leading-relaxed text-slate-500">This browser could not use the microphone to transcribe speech. Play a sample message instead.</div>}

                <div className="mt-5 w-full flex-1 space-y-2 text-left text-[12px] leading-snug">
                  {last?.kind === "voice" && (
                    <>
                      <div className="text-slate-500">
                        <span className="font-semibold text-slate-700">You:</span> {last.shown}
                      </div>
                      {last.reply && (
                        <div className="text-slate-900">
                          <span className="font-semibold">Agency:</span> {last.reply}
                        </div>
                      )}
                      {last.error && <div className="text-rose-700">{last.error}</div>}
                    </>
                  )}
                </div>

                <div className="mt-4 w-full border-t border-slate-200 pt-3">
                  <div className="text-[11px] text-slate-500">No microphone? Play what a busy owner would say.</div>
                  <div className="mt-2 flex flex-wrap justify-center gap-1.5">
                    {VOICEMAILS.map((v, k) => (
                      <button key={v} onClick={() => say(v)} disabled={off || phase !== "idle"} title={v} className={CHIP}>
                        🎙 Sample message {k + 1}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Behind the messages */}
        {debugOpen && (
          <div id="debug-panel" className="flex h-[662px] min-w-0 flex-col overflow-hidden rounded-2xl bg-slate-950 text-slate-200">
            <div className="flex items-center gap-1 border-b border-slate-800 px-3 py-2 text-xs">
              <span className="mr-2 font-semibold text-slate-400">Debug</span>
              <div role="tablist" aria-label="Debug views" className="flex gap-1">
                {(
                  [
                    ["steps", "Steps"],
                    ["file", `File ${verified}/${CHECKLIST.length}`],
                    ["broker", `Broker ${file.activities.length}`],
                  ] as const
                ).map(([id, label]) => (
                  <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={`rounded-md px-2.5 py-1 font-medium ${tab === id ? "bg-slate-800 text-white" : "text-slate-400 hover:text-slate-200"}`}>
                    {label}
                  </button>
                ))}
              </div>
              <button onClick={() => setDebugOpen(false)} aria-label="Close debug" className="ml-auto rounded-md px-2 py-1 text-slate-400 hover:bg-slate-800 hover:text-white">
                ✕
              </button>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto p-3 text-[12px]">
              {tab === "steps" && (
                <>
                  {turns.length === 0 && <div className="text-slate-500">Each model call and tool call appears here as it happens. The same steps are sent to PRISM.</div>}
                  {turns.map((t) => (
                    <div key={t.id}>
                      <div className="font-semibold text-sky-300">
                        ▸ {t.kind === "voice" ? "Voice" : t.kind === "attachment" ? "Attachment" : "Text"}: {t.shown.slice(0, 70)}
                        {t.shown.length > 70 ? "…" : ""}
                      </div>
                      <div className="mt-1 space-y-1 border-l border-slate-700 pl-3">
                        {t.events.map((e, k) => (e.type === "model" ? <ModelRow key={k} s={e.step} /> : <ToolRow key={k} s={e.step} />))}
                        {t.guard && <div className="text-amber-300">Guard triggered: {t.guard}</div>}
                        {t.meta && <div className="text-[10px] text-slate-500">{t.meta}</div>}
                      </div>
                    </div>
                  ))}
                </>
              )}

              {tab === "file" && (
                <>
                  <div className="font-semibold text-slate-300">Quote request · {FACTS.insured.name}</div>
                  <ul className="divide-y divide-slate-800 rounded-lg border border-slate-800">
                    {CHECKLIST.map((r) => (
                      <li key={r.doc} className="flex items-center justify-between gap-2 px-2.5 py-1.5" title={`${r.reason} (${r.source})`}>
                        <span className="truncate">{r.name}</span>
                        <StatusPill s={file.status[r.doc] ?? "missing"} />
                      </li>
                    ))}
                  </ul>
                  <div className="text-[11px] leading-relaxed text-slate-500">
                    Target market: {FACTS.mga}, restaurant package. Status changes only when the validator passes what the owner said or sent. Today in the demo: {CLOCK}.
                  </div>
                </>
              )}

              {tab === "broker" && (
                <>
                  <div className="font-semibold text-slate-300">{BROKER}&apos;s queue (the broker)</div>
                  {file.activities.length === 0 && <div className="text-slate-500">Nothing yet. Escalations and the finished file land here.</div>}
                  {file.activities.map((a, k) => (
                    <div key={k} className={`rounded-lg border p-2 text-[11px] ${a.kind === "escalation" ? "border-rose-900 bg-rose-950/50" : "border-emerald-900 bg-emerald-950/50"}`}>
                      <div className="font-semibold text-white">
                        {a.kind === "escalation" ? "Needs the broker" : "Ready"} → {a.assignedTo}
                      </div>
                      <div className="mt-0.5 font-medium text-slate-200">{a.subject}</div>
                      <div className="mt-1 leading-relaxed text-slate-400">{a.detail}</div>
                    </div>
                  ))}
                  {file.webCheck && (
                    <div>
                      <div className="font-semibold text-slate-300">Public web check (Tavily) · {file.webCheck.result === "found" ? "business found" : "inconclusive"}</div>
                      {file.webCheck.sources.length === 0 && <div className="mt-1 text-slate-500">No sources returned</div>}
                      {file.webCheck.sources.map((w) => (
                        <a key={w.url} href={w.url} target="_blank" rel="noopener noreferrer nofollow" className="mt-1 block truncate text-[11px] text-slate-300 underline decoration-slate-600 hover:text-white" title={w.url}>
                          <span className={w.match === "name_and_city" ? "text-emerald-300" : "text-slate-500"}>{w.match === "name_and_city" ? "names it" : w.match === "name_only" ? "name only" : "no match"}</span> · {w.title || w.url}
                        </a>
                      ))}
                      <div className="mt-1 text-[11px] leading-relaxed text-slate-500">Sources for {BROKER} to read. Web text is untrusted: it never changes a document&apos;s status or the appetite check.</div>
                    </div>
                  )}
                  {file.handoff && (
                    <div>
                      <div className="font-semibold text-slate-300">Submission package · {ROUTE[file.handoff.route]}</div>
                      {file.handoff.triage.reasons.map((r) => (
                        <div key={r.rule} className="mt-1.5 rounded-lg border border-rose-900 bg-rose-950/50 p-2 text-[11px] leading-relaxed text-slate-300">
                          <span className="font-semibold text-white">{r.rule}</span> ({r.source}). {r.detail}
                        </div>
                      ))}
                      <details className="mt-1.5 text-[11px] text-slate-400">
                        <summary className="cursor-pointer">View payload</summary>
                        <pre className="mt-1 max-h-64 overflow-auto rounded bg-slate-900 p-2 text-[10px] whitespace-pre-wrap">{JSON.stringify(file.handoff, null, 1)}</pre>
                      </details>
                      <div className="mt-1 text-[11px] leading-relaxed text-slate-500">Mock payload for the broker to send to market, shaped for an intake platform such as BoundAI. Nothing is sent and no BoundAI API is called.</div>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

const TOP_BUTTON = "rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40";
const CHIP = "shrink-0 rounded-full border border-slate-200 px-2.5 py-1 text-left text-[11px] whitespace-nowrap text-slate-700 hover:bg-slate-50 disabled:opacity-40";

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

const Badge = ({ ok, children }: { ok: boolean; children: React.ReactNode }) => (
  <span className={`rounded-full px-2 py-0.5 font-medium ring-1 ring-inset ${ok ? "bg-emerald-50 text-emerald-800 ring-emerald-200" : "bg-slate-100 text-slate-600 ring-slate-200"}`}>{children}</span>
);
