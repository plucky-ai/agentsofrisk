"use client";

import { useEffect, useRef, useState } from "react";
import type { ModelStep, ToolStep } from "@/lib/agent/agent";
import { BROKER, CHECKLIST, CLOCK, initialState, type SubmissionState } from "@/lib/agent/state";
import { INBOX, type InboundDoc } from "@/lib/submission/inbox";
import { FACTS } from "@/lib/submission/scenario";
import type { Check } from "@/lib/submission/types";
import { LiveCall, type CallHandle } from "./LiveCall";
import { CallSteps, RecordedCall } from "./RecordedCall";
import { StatusPill } from "./ui";

type Health = { gateway_configured: boolean; prism_configured: boolean; tavily_configured?: boolean; voice_configured?: boolean; model: string; agent_id: string };
type TurnEvent = { type: "model"; step: ModelStep } | { type: "tool"; step: ToolStep };
type Turn = {
  id: number;
  kind: "text" | "attachment" | "voice";
  /** What the broker's bubble shows. */
  shown: string;
  /** What goes into the conversation history for later turns. */
  content: string;
  events: TurnEvent[];
  reply?: string;
  error?: string;
  guard?: string | null;
  meta?: string;
  /** Whether this turn's trace reached PRISM. */
  traced?: "sent" | "off" | "failed";
  session?: string;
};

const FIRST_TEXT =
  "Hi, this is Dana Whitfield from Riverside Kitchen. Our insurance renews January 1, 2027 and I need a quote. The business is Whitfield Hospitality Group LLC. We have 3 restaurants in Austin, 9 years in business, about $6,400,000 a year in sales and 22% of that is liquor. We have had 2 claims in the last 5 years.";
const TEXTS = ["Is that everything you need from me?", "We might open a bar in Oklahoma next year, mostly liquor, about 60% of sales. Could you insure that too?"];
const ROUTE = { ready_to_submit: "Ready to send to market", broker_review_referral: "Broker review: market will refer", broker_review_outside_appetite: "Broker review: outside this market" } as const;
type TalkSide = "live" | "recording";
type DebugTab = "steps" | "file" | "broker";

/**
 * The live agent as the owner meets it: a phone and an orb side by side. The
 * phone is a live text thread. The orb is a call: live (ElevenLabs hears the
 * owner and speaks the agent's reply) or a recording of one. Everything reaches
 * the same agent through POST /api/chat. Once either is in use, the other gives
 * way to the debug panel for the one in use. "Start over" brings both back.
 */
export function LiveAgent() {
  const [health, setHealth] = useState<Health | null>(null);
  const [healthError, setHealthError] = useState(false);
  const [file, setFile] = useState<SubmissionState>(initialState);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState("");
  const [attachOpen, setAttachOpen] = useState(false);
  /** The clip of the recorded call that is playing, and whether the call has been played since the last reset. */
  const [clip, setClip] = useState<number | null>(null);
  const [called, setCalled] = useState(false);
  const [resets, setResets] = useState(0);
  /** Which call the orb is on, once one of its two buttons has been tapped. */
  const [picked, setPicked] = useState<TalkSide | null>(null);
  /** Why a live call failed and the recording took over, if it did. */
  const [backup, setBackup] = useState<string | null>(null);
  const [tab, setTab] = useState<DebugTab>("steps");
  const session = useRef<string | null>(null);
  const liveCall = useRef<CallHandle>(null);
  const recordedCall = useRef<CallHandle>(null);
  const thread = useRef<HTMLDivElement>(null);
  /** The newest conversation, for callbacks that outlive a render. */
  const latest = useRef({ turns, file, busy });

  useEffect(() => {
    latest.current = { turns, file, busy };
  });

  useEffect(() => {
    fetch("/api/chat")
      .then((r) => r.json())
      .then(setHealth)
      .catch(() => setHealthError(true));
  }, []);

  useEffect(() => {
    thread.current?.scrollTo({ top: thread.current.scrollHeight, behavior: "smooth" });
  }, [turns]);

  const live = !!health?.gateway_configured;
  const off = busy || !live;

  /** One id per conversation, shared by the agent and the speech steps so PRISM groups them. */
  const sessionId = () => (session.current ??= `demo-${crypto.randomUUID()}`);

  /** Send one message from the owner. Resolves to the agent's reply, or null if there was none. */
  async function send(kind: Turn["kind"], shown: string, content: string, document?: { text: string; from: string }): Promise<string | null> {
    const now = latest.current;
    if (now.busy || !live) return null;
    now.busy = true;
    setAttachOpen(false);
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
        body: JSON.stringify({ messages: [...history, { role: "user", content }], document, state: now.file, session_id: sessionId(), source: `demo-${kind}` }),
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
            patch((t) => ({ ...t, reply: e.reply, guard: e.guard, traced: e.traced, session: e.session_id, meta: `${e.model} · ${(e.latency_ms / 1000).toFixed(1)}s · ${e.usage.inputTokens + e.usage.outputTokens} tokens` }));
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

  function reset() {
    session.current = null;
    setFile(initialState());
    setTurns([]);
    setClip(null);
    setCalled(false);
    // A new key remounts the recorded call, which stops its audio.
    setResets((n) => n + 1);
    setPicked(null);
    setBackup(null);
  }

  const attach = (d: InboundDoc) => send("attachment", d.label, `Here is a photo of a document: "${d.label}".`, { text: d.text, from: d.from });
  const running = turns.length > 0 ? (turns[0].kind === "voice" ? "talk" : "text") : called ? "talk" : null;
  const talkSide: TalkSide = picked ?? "recording";
  /** The debug panel follows the live conversation, unless the recording is what is on screen. */
  const liveDebug = turns.length > 0 && (running === "text" || talkSide === "live");
  const lastSpoken = turns.findLast((t) => t.kind === "voice");
  const verified = CHECKLIST.filter((r) => file.status[r.doc] === "verified").length;

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2 text-[11px]">
        <div className="ml-auto flex gap-2">
          <button onClick={reset} disabled={busy || !running} className={TOP_BUTTON}>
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

      <div className="mt-4 grid items-center gap-6 lg:grid-cols-[400px_minmax(0,1fr)_400px]">
        {/* The owner's phone, texting */}
        {running !== "talk" && (
          <Phone label="Text">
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
          </Phone>
        )}

        {!running && <div className="text-center text-sm text-slate-400">or</div>}

        {/* Behind whichever phone is in use. On a wide screen it takes the other phone's place. */}
        {running && (
          <div className={`flex h-[662px] min-w-0 flex-col overflow-hidden rounded-2xl bg-slate-950 text-slate-200 lg:col-span-2 ${running === "talk" ? "order-last lg:order-none" : ""}`}>
            <div className="flex items-center gap-1 border-b border-slate-800 px-3 py-2 text-xs">
              <span className="mr-2 font-semibold text-slate-400">Debug</span>
              {liveDebug ? (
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
              ) : (
                <span className="rounded-md bg-slate-800 px-2.5 py-1 font-medium text-white">Recorded call</span>
              )}
              <button onClick={reset} disabled={busy} className="ml-auto rounded-md px-2 py-1 text-slate-400 hover:bg-slate-800 hover:text-white disabled:opacity-40">
                Back to text and talk
              </button>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto p-3 text-[12px]">
              {!liveDebug && <CallSteps playing={clip} />}

              {liveDebug && tab === "steps" && (
                <>
                  {health && (
                    <div className="space-y-1.5 rounded-lg border border-slate-800 bg-slate-900/60 p-2.5 text-[11px] leading-relaxed">
                      <div className="flex items-start gap-2">
                        <Sponsor name="PRISM" on={health.prism_configured} />
                        <span className="text-slate-400">{health.prism_configured ? <>Every turn below is sent as one trace to <span className="font-mono text-slate-300">{health.agent_id}</span>, with each model and tool call.</> : "Tracing is off on this deployment. No traces are sent."}</span>
                      </div>
                      <div className="flex items-start gap-2">
                        <Sponsor name="Tavily" on={!!health.tavily_configured} />
                        <span className="text-slate-400">{health.tavily_configured ? "Searches the public web to check the business exists, when the agent calls verify_business_online." : "Web search is off on this deployment. The business check will report it as unavailable."}</span>
                      </div>
                      <div className="flex items-start gap-2">
                        <Sponsor name="ElevenLabs" on={!!health.voice_configured} />
                        <span className="text-slate-400">{health.voice_configured ? "On a live call, turns what the owner says into text for the agent and reads the agent's reply aloud. Each speech step is its own trace." : "Live voice is off on this deployment. The recorded call still plays."}</span>
                      </div>
                    </div>
                  )}
                  {turns.length === 0 && <div className="text-slate-500">Each model call and tool call appears here as it happens.</div>}
                  {turns.map((t) => (
                    <div key={t.id}>
                      <div className="font-semibold text-sky-300">
                        ▸ {t.kind === "attachment" ? "Attachment" : t.kind === "voice" ? "Voice" : "Text"}: {t.shown.slice(0, 70)}
                        {t.shown.length > 70 ? "…" : ""}
                      </div>
                      <div className="mt-1 space-y-1 border-l border-slate-700 pl-3">
                        {t.events.map((e, k) => (e.type === "model" ? <ModelRow key={k} s={e.step} /> : <ToolRow key={k} s={e.step} />))}
                        {t.guard && <div className="text-amber-300">Guard triggered: {t.guard}</div>}
                        {t.traced && t.traced !== "off" && (
                          <div className="flex items-center gap-2 font-mono text-[11px]">
                            <Sponsor name="PRISM" on={t.traced === "sent"} />
                            <span className={t.traced === "sent" ? "text-violet-200" : "text-rose-300"}>{t.traced === "sent" ? `trace sent · session ${t.session}` : "trace was not accepted"}</span>
                          </div>
                        )}
                        {t.meta && <div className="text-[10px] text-slate-500">{t.meta}</div>}
                      </div>
                    </div>
                  ))}
                </>
              )}

              {liveDebug && tab === "file" && (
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

              {liveDebug && tab === "broker" && (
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

        {/* The call: just the orb, no phone around it */}
        {running !== "text" && (
          <div className="mx-auto flex w-full max-w-[400px] flex-col items-center py-6">
            <div className="text-sm font-semibold text-slate-900">Talk {FACTS.broker.agency}</div>
            <div className="mb-8 text-[11px] text-slate-500">You are {FACTS.insured.contact}, a restaurant owner</div>
            {/* Both stay mounted, so a tap on one's button can start the other at once. */}
            <div className={talkSide === "live" ? "" : "hidden"}>
              <LiveCall
                key={resets}
                ref={liveCall}
                onRecording={() => {
                  setBackup(null);
                  setPicked("recording");
                  recordedCall.current?.start();
                }}
                onDead={(why) => {
                  setBackup(why);
                  setPicked("recording");
                  recordedCall.current?.start();
                }}
                off={off}
                busy={busy}
                ask={(shown, content) => send("voice", shown, content)}
                sessionId={sessionId}
                last={lastSpoken}
              />
            </div>
            <div className={talkSide === "recording" ? "" : "hidden"}>
              <RecordedCall
                key={resets}
                ref={recordedCall}
                live={!health?.voice_configured ? "Live voice is off: ELEVENLABS_KEY is not set on the server." : !live ? "Live voice needs the agent, which is not connected." : busy ? "The agent is answering a text." : null}
                backup={backup}
                onLive={() => {
                  setBackup(null);
                  setClip(null);
                  setPicked("live");
                  liveCall.current?.start();
                }}
                onPlaying={(c) => {
                  setClip(c);
                  if (c !== null) setCalled(true);
                }}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/** The owner's phone. */
function Phone({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-[400px] rounded-[2.2rem] border border-slate-300 bg-slate-900 p-2.5 shadow-xl">
      <div className="flex h-[640px] flex-col overflow-hidden rounded-[1.7rem] bg-white">
        <div className="border-b border-slate-200 bg-slate-50 px-4 pt-2.5 pb-2 text-center">
          <div className="text-sm font-semibold text-slate-900">
            {label} {FACTS.broker.agency}
          </div>
          <div className="text-[11px] text-slate-500">You are {FACTS.insured.contact}, a restaurant owner</div>
        </div>
        {children}
      </div>
    </div>
  );
}

const TOP_BUTTON = "rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40";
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
        {s.tool === "verify_business_online" && (
          <>
            <Sponsor name="Tavily" on={out.checked !== false} />{" "}
          </>
        )}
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

/** Marks a step that ran on a sponsor's tool. Dimmed when that tool is off or the call failed. */
const SPONSOR = { PRISM: "bg-violet-500/20 text-violet-200 ring-violet-400/40", Tavily: "bg-amber-500/20 text-amber-200 ring-amber-400/40", ElevenLabs: "bg-sky-500/20 text-sky-200 ring-sky-400/40" } as const;
const Sponsor = ({ name, on }: { name: keyof typeof SPONSOR; on: boolean }) => (
  <span className={`inline-block shrink-0 rounded px-1.5 py-px font-sans text-[10px] font-semibold tracking-wide uppercase ring-1 ring-inset ${on ? SPONSOR[name] : "bg-slate-800 text-slate-500 ring-slate-700"}`}>{name}</span>
);
