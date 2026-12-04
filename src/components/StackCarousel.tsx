"use client";

import { useRef, useState, type KeyboardEvent, type ReactNode } from "react";

import { PRISM_FINDINGS, SYSTEMS, type SystemId } from "@/content/stack";

const WHITE = "rgba(255,255,255,0.95)";
const CARD = { fill: "rgba(255,255,255,0.94)", filter: "url(#stack-shadow)" };
const LABEL = { fontSize: 10, fill: "var(--ink-3)" };
const TEXT = { fontSize: 12.5, fontWeight: 500, fill: "var(--ink)" };

/** A white pill holding a dot and a result, as on the cards at plucky.ai. */
function Pill({ x, y, w, text, on = false }: { x: number; y: number; w: number; text: string; on?: boolean }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height="24" rx="12" fill="#fff" stroke="rgba(0,0,0,0.12)" />
      <circle cx={x + 13} cy={y + 12} r="3" fill={on ? "var(--mark)" : "#c9c9c9"} />
      <text x={x + 22} y={y + 16} style={{ fontSize: 10.5, fill: "var(--ink)" }}>
        {text}
      </text>
    </g>
  );
}

/**
 * One drawing per technology, in the manner of plucky.ai: white cards and
 * white lines over a grained gradient, with a single orange mark.
 */
const ART: Record<SystemId, ReactNode> = {
  // What PRISM found in our own traces: totals, then the traces it flagged.
  prism: (
    <>
      <rect x="36" y="24" width="328" height="252" rx="18" {...CARD} />
      <text x="58" y="56" style={{ ...TEXT, fontWeight: 600 }}>
        PRISM findings
      </text>
      <Pill x={196} y={40} w={146} text={`Real data, ${PRISM_FINDINGS.asOf}`} />
      {PRISM_FINDINGS.stats.map((stat, i) => (
        <g key={stat.label}>
          <text x={58 + i * 98} y="102" style={{ fontSize: 24, fontWeight: 600, fill: "var(--ink)", letterSpacing: "-0.03em" }}>
            {stat.value}
          </text>
          <text x={58 + i * 98} y="118" style={LABEL}>
            {stat.label}
          </text>
        </g>
      ))}
      <path d="M58 136h284" stroke="rgba(0,0,0,0.1)" />
      {PRISM_FINDINGS.flags.map((flag, i) => (
        <g key={flag.traces}>
          <circle cx="62" cy={164 + i * 40} r={"fault" in flag ? 4.5 : 3.5} fill={"fault" in flag ? "var(--mark)" : "var(--ink)"} />
          <text x="78" y={160 + i * 40} style={{ ...LABEL, fontFamily: "var(--font-geist-mono), ui-monospace, monospace", fontSize: 9.5 }}>
            Flagged in {flag.traces}
          </text>
          <text x="78" y={175 + i * 40} style={{ ...TEXT, fontSize: 11.5 }}>
            {flag.text}
          </text>
        </g>
      ))}
    </>
  ),
  // Pull requests joining one branch.
  merget: (
    <>
      {[60, 150, 240].map((y) => (
        <path key={y} d={`M136 ${y}C196 ${y} 196 150 256 150`} fill="none" stroke={WHITE} strokeWidth="1.5" />
      ))}
      <path d="M256 150H400" stroke={WHITE} strokeWidth="1.5" />
      {["Pull request 5", "Pull request 6", "Pull request 8"].map((name, i) => (
        <g key={name}>
          <rect x="24" y={44 + i * 90} width="124" height="32" rx="10" {...CARD} />
          <text x="38" y={64 + i * 90} style={{ ...TEXT, fontSize: 11.5 }}>
            {name}
          </text>
          <circle cx="134" cy={60 + i * 90} r="3" fill="var(--ink)" />
        </g>
      ))}
      <rect x="232" y="132" width="84" height="36" rx="18" {...CARD} />
      <text x="254" y="154.5" style={TEXT}>
        main
      </text>
      <circle cx="298" cy="150" r="3.5" fill="var(--mark)" />
    </>
  ),
  // A web check on the business, with its results.
  tavily: (
    <>
      <rect x="54" y="58" width="292" height="184" rx="18" {...CARD} />
      <rect x="76" y="80" width="248" height="34" rx="17" fill="#fff" stroke="rgba(0,0,0,0.12)" />
      <circle cx="96" cy="96" r="5.5" fill="none" stroke="var(--ink)" strokeWidth="1.5" />
      <path d="M100 100l5 5" stroke="var(--ink)" strokeWidth="1.5" strokeLinecap="round" />
      <text x="114" y="101" style={{ ...TEXT, fontWeight: 400, fill: "var(--ink-2)" }}>
        Business name, city
      </text>
      <path d="M76 178h248" stroke="rgba(0,0,0,0.1)" />
      <text x="76" y="152" style={TEXT}>
        Names the business
      </text>
      <Pill x={264} y={136} w={60} text="Yes" />
      <text x="76" y="210" style={TEXT}>
        Names its city
      </text>
      <Pill x={254} y={194} w={70} text="Found" on />
    </>
  ),
  // A voice, with the point being read.
  elevenlabs: (
    <>
      {[14, 26, 52, 34, 78, 46, 112, 64, 132, 88, 150, 96, 124, 60, 104, 42, 70, 30, 48, 20, 12].map((h, i) => (
        <path key={i} d={`M${60 + i * 14} ${150 - h / 2}v${h}`} stroke={WHITE} strokeWidth="3" strokeLinecap="round" />
      ))}
      <path d="M200 0V300" stroke={WHITE} strokeWidth="1.5" />
      <circle cx="200" cy="150" r="13" fill="rgba(255,255,255,0.35)" />
      <circle cx="200" cy="150" r="5.5" fill="var(--mark)" />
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
            <span className="pb-logo-chip">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={item.logo} alt="" />
            </span>
            <span>{item.name}</span>
          </button>
        ))}
      </div>

      <div className="pb-card pb-card--stack mt-4 sm:mt-5">
        <div className="flex flex-col p-7 sm:p-10 md:order-first md:min-h-[460px] md:p-12 max-md:order-last">
          <div key={slide.id} id="stack-panel" role="tabpanel" aria-labelledby={`stack-tab-${slide.id}`} className="pb-slide min-h-[21em] sm:min-h-[17em] md:min-h-0">
            <p className="pb-label">{slide.name}</p>
            <h3 className="pb-h3 mt-2">{slide.title}</h3>
            <p className="pb-body mt-3">{slide.body}</p>
            <ul className="pb-points" aria-label={`${slide.name}, in this build`}>
              {slide.points.map((point) => (
                <li key={point}>{point}</li>
              ))}
            </ul>
          </div>
          <div className="mt-auto flex flex-wrap items-center justify-between gap-4 pt-8">
            <a className="pb-button" href={slide.cta.href}>
              {slide.cta.label}
            </a>
            <div className="flex items-center gap-2">
              <p className="pb-small mr-2 tabular-nums" aria-hidden="true">
                {index + 1} / {slides.length}
              </p>
              <button type="button" className="pb-arrow" aria-label="Previous technology" onClick={() => setIndex(step(-1))}>
                <span aria-hidden="true">←</span>
              </button>
              <button type="button" className="pb-arrow" aria-label="Next technology" onClick={() => setIndex(step(1))}>
                <span aria-hidden="true">→</span>
              </button>
            </div>
          </div>
        </div>
        <div className="pb-art max-md:aspect-[4/3]" style={{ backgroundImage: `url(/home/art/grain-${slide.id}.webp)` }}>
          <svg key={slide.id} viewBox="0 0 400 300" aria-hidden="true" className="pb-slide absolute inset-0 size-full">
            <defs>
              <filter id="stack-shadow" x="-20%" y="-20%" width="140%" height="150%">
                <feDropShadow dx="0" dy="10" stdDeviation="12" floodColor="#000" floodOpacity="0.14" />
              </filter>
            </defs>
            {ART[slide.id]}
          </svg>
        </div>
      </div>
    </div>
  );
}
