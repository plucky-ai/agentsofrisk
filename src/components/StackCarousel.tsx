"use client";

import { useRef, useState, type KeyboardEvent, type ReactNode } from "react";

import { SYSTEMS, type SystemId } from "@/content/stack";

const INK = "var(--ink)";
const MARK = "var(--mark)";
const FAINT = "var(--rule-2)";

/** One line drawing per technology: ink strokes and a single orange mark. */
const ART: Record<SystemId, ReactNode> = {
  // A trace: steps on a timeline, one flagged.
  prism: (
    <>
      <path d="M40 40v80" stroke={FAINT} strokeWidth="2" />
      {[40, 80, 120].map((y, i) => (
        <g key={y}>
          <circle cx="40" cy={y} r="7" fill={i === 1 ? MARK : "var(--floor)"} stroke={i === 1 ? MARK : INK} strokeWidth="2" />
          <path d={`M64 ${y}h${[120, 84, 104][i]}`} stroke={i === 1 ? INK : FAINT} strokeWidth="6" strokeLinecap="round" />
        </g>
      ))}
    </>
  ),
  // Three branches joining one line.
  merget: (
    <>
      <path d="M24 36h52c28 0 28 44 56 44M24 124h52c28 0 28-44 56-44M24 80h192" fill="none" stroke={INK} strokeWidth="2" strokeLinecap="round" />
      {[36, 80, 124].map((y) => (
        <circle key={y} cx="24" cy={y} r="6" fill="var(--floor)" stroke={INK} strokeWidth="2" />
      ))}
      <circle cx="216" cy="80" r="8" fill={MARK} />
    </>
  ),
  // A web page under a magnifier, confirmed.
  tavily: (
    <>
      <rect x="28" y="28" width="136" height="104" rx="10" fill="none" stroke={INK} strokeWidth="2" />
      <path d="M28 52h136" stroke={INK} strokeWidth="2" />
      <path d="M46 74h72M46 92h48M46 110h60" stroke={FAINT} strokeWidth="6" strokeLinecap="round" />
      <circle cx="172" cy="100" r="26" fill="var(--floor)" stroke={INK} strokeWidth="2" />
      <path d="M191 119l21 21" stroke={INK} strokeWidth="2" strokeLinecap="round" />
      <path d="M161 100l8 8 14-16" fill="none" stroke={MARK} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  // A voice waveform.
  elevenlabs: (
    <>
      {[18, 40, 70, 34, 96, 56, 84, 28, 62, 44, 20].map((h, i) => (
        <path key={i} d={`M${40 + i * 16} ${80 - h / 2}v${h}`} stroke={i === 4 ? MARK : INK} strokeWidth="6" strokeLinecap="round" />
      ))}
    </>
  ),
};

/**
 * One technology at a time. Click a logo, use the arrows, or press the left
 * and right keys while a logo has focus.
 */
export function StackCarousel() {
  const slides = SYSTEMS.slides;
  const [index, setIndex] = useState(0);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const slide = slides[index];

  const step = (by: number) => (index + by + slides.length) % slides.length;

  function onKeyDown(event: KeyboardEvent) {
    const by = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!by) return;
    event.preventDefault();
    const next = step(by);
    setIndex(next);
    tabs.current[next]?.focus();
  }

  return (
    <div>
      <div role="tablist" aria-label="Technologies" className="grid grid-cols-4 gap-2 sm:gap-4" onKeyDown={onKeyDown}>
        {slides.map((item, i) => (
          <button
            key={item.id}
            ref={(el) => {
              tabs.current[i] = el;
            }}
            type="button"
            role="tab"
            id={`stack-tab-${item.id}`}
            aria-selected={i === index}
            aria-controls="stack-panel"
            tabIndex={i === index ? 0 : -1}
            onClick={() => setIndex(i)}
            className={`pb-logo-tab ${i === index ? "is-active" : ""}`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={item.logo} alt="" className="h-7 w-auto sm:h-8" />
            <span className="mt-2.5 block text-[13px] font-medium sm:text-[14px]">{item.name}</span>
          </button>
        ))}
      </div>

      <div className="pb-card mt-4 sm:mt-5">
        <div
          key={slide.id}
          id="stack-panel"
          role="tabpanel"
          aria-labelledby={`stack-tab-${slide.id}`}
          className="pb-slide grid items-center gap-6 p-7 sm:min-h-[300px] sm:grid-cols-2 sm:gap-10 sm:p-12"
        >
          <svg viewBox="0 0 240 160" aria-hidden="true" className="mx-auto w-full max-w-[300px]">
            {ART[slide.id]}
          </svg>
          <div className="min-h-[9.5em] sm:min-h-0">
            <h3 className="pb-h3">{slide.title}</h3>
            <p className="pb-body mt-3 max-w-[26em]">{slide.body}</p>
          </div>
        </div>
        <div className="flex items-center justify-between px-7 pb-7 sm:px-12 sm:pb-10">
          <p className="pb-small tabular-nums" aria-hidden="true">
            {index + 1} / {slides.length}
          </p>
          <div className="flex gap-2">
            <button type="button" className="pb-arrow" aria-label="Previous technology" onClick={() => setIndex(step(-1))}>
              <span aria-hidden="true">←</span>
            </button>
            <button type="button" className="pb-arrow" aria-label="Next technology" onClick={() => setIndex(step(1))}>
              <span aria-hidden="true">→</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
