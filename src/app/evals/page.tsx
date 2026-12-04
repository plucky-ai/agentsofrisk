import type { Metadata } from "next";
import Link from "next/link";

import { SiteFooter, SiteHeader } from "@/components/site";
import { evalRun, type EvalStatus } from "@/lib/evals";

export const metadata: Metadata = {
  title: "Test results",
  description: "PRISM test results for the agency quote intake agent, before and after each fix.",
};

const STATUS: Record<EvalStatus, { label: string; dot: string }> = {
  pass: { label: "Pass", dot: "bg-[#1f8a4c]" },
  fail: { label: "Fail", dot: "bg-[var(--mark)]" },
  not_checked: { label: "Not checked", dot: "bg-[#c9a227]" },
  pending: { label: "Pending", dot: "bg-[#c4c4c2]" },
};

function StatusBadge({ status, traceId }: { status: EvalStatus; traceId?: string }) {
  const { label, dot } = STATUS[status];
  return (
    <div className="flex flex-col gap-1.5">
      <span className="inline-flex w-fit items-center gap-2 rounded-full border border-[var(--rule-2)] bg-white px-3 py-1 text-[13px] font-medium whitespace-nowrap text-[var(--ink)]">
        <span aria-hidden className={`size-1.5 rounded-full ${dot}`} />
        {label}
      </span>
      {traceId && <code className="font-mono text-xs break-all text-[var(--ink-3)]">{traceId}</code>}
    </div>
  );
}

function passCount(side: "before" | "after") {
  return evalRun.cases.filter((c) => c[side].status === "pass").length;
}

export default function EvalsPage() {
  const total = evalRun.cases.length;
  const isPlaceholder = evalRun.cases.every((c) => c.before.status === "pending" && c.after.status === "pending");

  return (
    <>
      <SiteHeader />
      <main className="pb-container pt-20 pb-24 sm:pt-28 sm:pb-36">
        <p className="pb-label rise">Proven reliability</p>
        <h1 className="pb-h2 rise mt-3 max-w-[18ch]">Where the intake agent broke, and proof the fix held.</h1>
        <p className="pb-lede rise rise-2 mt-5 max-w-[32em]">
          Results from PRISM &ldquo;Test your AI&rdquo;: the same tests, run before and after each fix, with a trace for every result.
        </p>

        {isPlaceholder && (
          <p className="pb-small rise rise-2 mt-8 max-w-[44em] border-l-2 border-[var(--mark)] pl-4">
            No PRISM runs yet. Results appear here once &ldquo;Test your AI&rdquo; has run against <code className="font-mono text-[13px]">/api/chat</code>. Add them in{" "}
            <code className="font-mono text-[13px]">src/lib/evals.ts</code>.
          </p>
        )}

        <p className="pb-small rise rise-2 mt-6">
          <Link className="pb-link" href="/prism">
            See live traces and scores from PRISM <span aria-hidden="true">→</span>
          </Link>
        </p>

        <p className="pb-small rise rise-2 mt-3">
          <Link className="pb-link" href="/seed">
            Run the test conversations and send them to PRISM <span aria-hidden="true">→</span>
          </Link>
        </p>

        <section className="rise rise-3 mt-12 grid gap-5 sm:mt-16 sm:grid-cols-2">
          {(["before", "after"] as const).map((side) => (
            <div key={side} className={side === "after" ? "pb-dark p-7 sm:p-9" : "pb-card p-7 sm:p-9"}>
              <div className={`text-[14px] font-medium ${side === "after" ? "text-white/60" : "text-[var(--ink-3)]"}`}>
                {side === "before" ? "Before" : "After"} · <code className="font-mono text-[13px]">{side === "before" ? evalRun.beforeAgentId : evalRun.afterAgentId}</code>
              </div>
              <div className="mt-3 text-[56px] leading-none font-semibold tracking-[-0.04em] tabular-nums">{isPlaceholder ? "–" : `${passCount(side)}/${total}`}</div>
              <div className={`mt-2 text-[15px] ${side === "after" ? "text-white/70" : "text-[var(--ink-2)]"}`}>tests passing</div>
            </div>
          ))}
        </section>

        <section className="mt-16 overflow-x-auto sm:mt-20">
          <table className="pb-rows min-w-[640px]">
            <thead>
              <tr>
                <th>Test</th>
                <th>Before</th>
                <th>After</th>
                <th>Fix</th>
              </tr>
            </thead>
            <tbody>
              {evalRun.cases.map((c) => (
                <tr key={c.id}>
                  <td>
                    {c.name}
                    {c.source && <div className="mt-1 text-[13px] font-normal text-[var(--ink-3)]">Source: {c.source}</div>}
                  </td>
                  <td>
                    <StatusBadge {...c.before} />
                  </td>
                  <td>
                    <StatusBadge {...c.after} />
                  </td>
                  <td>{c.fix ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
