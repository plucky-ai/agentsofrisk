"use client";

import { useEffect, useRef, useState } from "react";
import call from "@/content/sample-call.json";

// The conversation in src/content/sample-call.json was produced by sending the
// owner's three messages to the deployed agent (POST /api/chat) and saving its
// replies unedited. Both sides were then read aloud with ElevenLabs. How to
// redo it after the agent changes: docs/ELEVENLABS.md.

/** What each tool call means to someone who does not read tool names. */
const STEP: Record<string, (n: number) => string> = {
  get_submission_file: () => "Read the file",
  submit_extraction: () => "Checked the application details",
  request_document: (n) => `Requested ${n} document${n === 1 ? "" : "s"}`,
  check_appetite: () => "Checked the market's guide",
  hand_off_submission: () => "Handed the file to the broker",
  escalate_to_broker: () => "Passed it to the broker",
};

function steps(tools: string[]): string[] {
  const counts = new Map<string, number>();
  for (const t of tools) counts.set(t, (counts.get(t) ?? 0) + 1);
  return [...counts].map(([tool, n]) => STEP[tool]?.(n) ?? tool);
}

const clock = (secs: number) => `${Math.floor(secs / 60)}:${String(Math.round(secs % 60)).padStart(2, "0")}`;

export function SampleCall() {
  const clips = call.turns.flatMap((t) => [t.ownerAudio, t.agentAudio]);
  /** Index into `clips` of the clip that is playing. */
  const [playing, setPlaying] = useState<number | null>(null);
  /** True while playing the whole call, so each clip starts the next. */
  const [whole, setWhole] = useState(false);
  const player = useRef<HTMLAudioElement | null>(null);

  useEffect(() => () => player.current?.pause(), []);

  function stop() {
    player.current?.pause();
    setPlaying(null);
    setWhole(false);
  }

  function start(index: number, continueAfter: boolean) {
    const audio = (player.current ??= new Audio());
    audio.onended = () => (continueAfter && index + 1 < clips.length ? start(index + 1, true) : stop());
    audio.src = clips[index];
    audio.play().catch(stop);
    setPlaying(index);
    setWhole(continueAfter);
  }

  const toggle = (index: number) => (playing === index ? stop() : start(index, false));
  const total = call.turns.reduce((n, t) => n + t.ownerSecs + t.agentSecs, 0);
  const date = new Date(call.recordedAt).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });

  return (
    <div className="mx-auto max-w-[860px] rounded-[28px] bg-[var(--panel)] p-5 text-left sm:p-10">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <button type="button" className="pb-button" onClick={() => (whole ? stop() : start(0, true))}>
          {whole ? "Stop" : `Play the call (${clock(total)})`}
        </button>
        <p className="pb-small">Or play any message on its own.</p>
      </div>

      <ol className="mt-8 space-y-4">
        {call.turns.map((t, i) => (
          <li key={i} className="space-y-4">
            <Message side="owner" name="Dana, the owner" secs={t.ownerSecs} active={playing === i * 2} onPlay={() => toggle(i * 2)} text={t.said} />
            <Message side="agent" name="The agency's assistant" secs={t.agentSecs} active={playing === i * 2 + 1} onPlay={() => toggle(i * 2 + 1)} text={t.reply} steps={steps(t.tools)} />
          </li>
        ))}
      </ol>

      <p className="pb-small mt-8 border-t border-[var(--rule-2)] pt-5 text-[13px]">
        A test call, not a customer. Dana&apos;s side is a script read by a synthetic voice. The assistant&apos;s replies are what the live agent answered to those messages on {date}, unedited, and the notes under each one are the steps it took. Both sides are read aloud by ElevenLabs. The business and the people are fictional.
      </p>
    </div>
  );
}

function Message({ side, name, secs, active, onPlay, text, steps }: { side: "owner" | "agent"; name: string; secs: number; active: boolean; onPlay: () => void; text: string; steps?: string[] }) {
  const agent = side === "agent";
  return (
    <div className={`flex items-start gap-3 ${agent ? "flex-row-reverse sm:pl-16" : "sm:pr-16"}`}>
      <button
        type="button"
        onClick={onPlay}
        aria-label={`${active ? "Stop" : "Play"}: ${name}, ${clock(secs)}`}
        className={`mt-1 grid h-10 w-10 shrink-0 place-items-center rounded-full text-[13px] transition-colors ${active ? "bg-[var(--mark)] text-white" : "bg-white text-[var(--ink)] hover:bg-[var(--rule)]"}`}
      >
        <span aria-hidden="true">{active ? "■" : "▶"}</span>
      </button>
      <div className={`min-w-0 rounded-[20px] px-5 py-4 ${agent ? "bg-[var(--ink)] text-white" : "bg-white text-[var(--ink)]"} ${active ? "outline-2 outline-offset-2 outline-[var(--mark)]" : ""}`}>
        <p className={`text-[13px] font-medium ${agent ? "text-white/60" : "text-[var(--ink-3)]"}`}>
          {name} · {clock(secs)}
        </p>
        <p className="mt-1.5 text-[16px] leading-[1.5] tracking-[-0.01em] whitespace-pre-line">{text}</p>
        {steps && steps.length > 0 && <p className="mt-3 border-t border-white/15 pt-2.5 text-[13px] leading-snug text-white/60">{steps.join(" · ")}</p>}
      </div>
    </div>
  );
}
