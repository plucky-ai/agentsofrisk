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
