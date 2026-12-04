import type { DocStatus } from "@/lib/submission/types";

export const STATUS_STYLE: Record<DocStatus, { label: string; cls: string; dot: string }> = {
  missing: { label: "Missing", cls: "bg-neutral-100 text-neutral-600 ring-neutral-200", dot: "bg-neutral-400" },
  requested: { label: "Requested", cls: "bg-amber-50 text-amber-800 ring-amber-200", dot: "bg-amber-500" },
  received: { label: "Received", cls: "bg-sky-50 text-sky-800 ring-sky-200", dot: "bg-sky-500" },
  rejected: { label: "Needs fix", cls: "bg-rose-50 text-rose-700 ring-rose-200", dot: "bg-rose-500" },
  verified: { label: "Verified", cls: "bg-emerald-50 text-emerald-800 ring-emerald-200", dot: "bg-emerald-500" },
};

export function StatusPill({ s }: { s: DocStatus }) {
  const st = STATUS_STYLE[s];
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${st.cls}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${st.dot}`} />
      {st.label}
    </span>
  );
}

export const usd = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD" });

const ORB_ICON = {
  play: <path d="M9 6.5v11a1 1 0 0 0 1.5.86l9.5-5.5a1 1 0 0 0 0-1.72l-9.5-5.5A1 1 0 0 0 9 6.5Z" />,
  stop: <rect x="7" y="7" width="10" height="10" rx="1.5" />,
  mic: <path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3Zm-6 9a1 1 0 0 1 2 0 4 4 0 0 0 8 0 1 1 0 1 1 2 0 6 6 0 0 1-5 5.92V20h2a1 1 0 1 1 0 2H9a1 1 0 1 1 0-2h2v-2.08A6 6 0 0 1 6 12Z" />,
  wait: (
    <>
      <circle cx="6" cy="12" r="1.8" />
      <circle cx="12" cy="12" r="1.8" />
      <circle cx="18" cy="12" r="1.8" />
    </>
  ),
};

export type OrbButton = { icon: keyof typeof ORB_ICON; label: string; onClick: () => void; disabled?: boolean };

/** The call orb, with its controls drawn in its middle: one while a call is on, or a choice of two before. */
export function Orb({ state, buttons }: { state: "idle" | "listening" | "thinking" | "speaking" | "paused"; buttons: OrbButton[] }) {
  return (
    <div className={`orb orb--${state}`}>
      {buttons.map((b) => (
        <button key={b.icon} onClick={b.onClick} disabled={b.disabled} aria-label={b.label} title={b.label} className="orb__button">
          <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden className="h-6 w-6">
            {ORB_ICON[b.icon]}
          </svg>
        </button>
      ))}
    </div>
  );
}
