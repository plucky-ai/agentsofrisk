"use client";

import { useEffect, useRef, useState } from "react";
import recording from "@/content/voice-demo.json";

// Written by scripts/record-voice-demo.mjs from a real run of POST /api/voice.
type RecordedTurn = {
  said: string;
  heard: string;
  callerAudio: string;
  tools: { tool: string; status: string }[];
  modelCalls: number;
  reply: string;
  spoken: string;
  guard: string | null;
  agentAudio: string;
  ms: { transcribe: number; agent: number; speak: number };
};
type Recording = { recordedAt: string | null; sessionId: string | null; agentId: string | null; model: string | null; sttModel: string | null; ttsModel: string | null; turns: RecordedTurn[] };

const REC = recording as Recording;
export const hasRecordedVoice = REC.turns.length > 0;

const secs = (ms: number) => `${(ms / 1000).toFixed(1)}s`;
/** Same words, ignoring case and punctuation. */
const sameWords = (a: string, b: string) => a.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim() === b.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

export function RecordedVoice() {
  const clips = REC.turns.flatMap((t) => [t.callerAudio, t.agentAudio]);
  /** Index into `clips` of the clip that is playing. */
  const [playing, setPlaying] = useState<number | null>(null);
  /** When true, the next clip starts as each one ends. */
  const [sequence, setSequence] = useState(false);
  const player = useRef<HTMLAudioElement | null>(null);

  useEffect(() => () => player.current?.pause(), []);

  function stop() {
    player.current?.pause();
    setPlaying(null);
    setSequence(false);
  }

  function start(index: number, inSequence: boolean) {
    const audio = (player.current ??= new Audio());
    audio.onended = () => (inSequence && index + 1 < clips.length ? start(index + 1, true) : stop());
    audio.src = clips[index];
    audio.play().catch(stop);
    setPlaying(index);
    setSequence(inSequence);
  }

  if (!hasRecordedVoice) return null;

  const date = REC.recordedAt ? new Date(REC.recordedAt).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" }) : "";

  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-slate-200 px-4 py-3">
        <button
          onClick={() => (sequence ? stop() : start(0, true))}
          className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500"
        >
          {sequence ? "Stop" : "Play the conversation"}
        </button>
        <div className="text-xs text-slate-500">
          Recorded {date} through <code className="font-mono">POST /api/voice</code> · {REC.turns.length} turns · PRISM session <code className="font-mono">{REC.sessionId}</code>
        </div>
      </div>

      <ol className="space-y-5 p-4">
        {REC.turns.map((t, i) => (
          <li key={i} className="space-y-2">
            <div className="flex items-start gap-2 sm:max-w-[80%]">
              <PlayButton active={playing === i * 2} onClick={() => (playing === i * 2 ? stop() : start(i * 2, false))} label={`caller, turn ${i + 1}`} />
              <div className="rounded-2xl rounded-tl-sm bg-slate-100 px-3.5 py-2.5">
                <div className="text-[11px] font-semibold text-slate-500">Caller</div>
                <p className="mt-0.5 text-sm leading-relaxed text-slate-900">{t.said}</p>
                <p className="mt-1.5 text-[11px] leading-snug text-slate-500">
                  {sameWords(t.said, t.heard) ? "Transcribed word for word" : <>Transcribed as: “{t.heard}”</>} · {secs(t.ms.transcribe)}
                </p>
              </div>
            </div>

            <div className="flex flex-row-reverse items-start gap-2 sm:ml-auto sm:max-w-[80%]">
              <PlayButton active={playing === i * 2 + 1} onClick={() => (playing === i * 2 + 1 ? stop() : start(i * 2 + 1, false))} label={`agent, turn ${i + 1}`} />
              <div className="rounded-2xl rounded-tr-sm bg-indigo-50 px-3.5 py-2.5 ring-1 ring-indigo-100 ring-inset">
                <div className="text-[11px] font-semibold text-indigo-700">Agent</div>
                <p className="mt-0.5 text-sm leading-relaxed whitespace-pre-wrap text-slate-900">{t.reply}</p>
                {t.guard && <p className="mt-1.5 text-[11px] font-medium text-amber-700">Guard triggered: {t.guard}</p>}
                <p className="mt-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[11px] leading-snug text-slate-500">
                  {t.tools.length ? (
                    t.tools.map((s, k) => (
                      <code key={k} className={`rounded px-1 py-0.5 font-mono text-[10px] ${s.status === "ok" ? "bg-white text-slate-700" : "bg-rose-100 text-rose-700"}`}>
                        {s.tool}
                      </code>
                    ))
                  ) : (
                    <span>No tool calls</span>
                  )}
                  <span>
                    · answered in {secs(t.ms.agent)} · spoken in {secs(t.ms.speak)}
                  </span>
                </p>
              </div>
            </div>
          </li>
        ))}
      </ol>

      <div className="border-t border-slate-200 px-4 py-3 text-[11px] leading-relaxed text-slate-500">
        The caller is a synthetic voice reading a script; no real person or claim is involved. Everything after that is the live system: {REC.sttModel} transcribed the audio, the agent ({REC.agentId}, {REC.model}) answered with its usual tools and checks, and {REC.ttsModel} spoke the reply. Nothing shown here was edited.
      </div>
    </div>
  );
}

function PlayButton({ active, onClick, label }: { active: boolean; onClick: () => void; label: string }) {
  return (
    <button
      onClick={onClick}
      aria-label={`${active ? "Stop" : "Play"} ${label}`}
      className={`mt-1 grid h-8 w-8 shrink-0 place-items-center rounded-full text-xs ring-1 ring-inset ${active ? "bg-indigo-600 text-white ring-indigo-600" : "bg-white text-slate-700 ring-slate-300 hover:bg-slate-50"}`}
    >
      {active ? "■" : "▶"}
    </button>
  );
}
