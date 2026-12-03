import type { Metadata } from "next";
import { evalRun, type EvalStatus } from "@/lib/evals";

export const metadata: Metadata = {
  title: "PRISM evals",
  description: "Before/after PRISM test results for our agent.",
};

const statusStyles: Record<EvalStatus, { label: string; className: string }> = {
  pass: {
    label: "Pass",
    className: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300",
  },
  fail: {
    label: "Fail",
    className: "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300",
  },
  not_checked: {
    label: "Not checked",
    className: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300",
  },
  pending: {
    label: "Pending",
    className: "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400",
  },
};

function StatusBadge({ status, traceId }: { status: EvalStatus; traceId?: string }) {
  const { label, className } = statusStyles[status];
  return (
    <div className="flex flex-col gap-1">
      <span className={`inline-flex w-fit rounded-full px-2 py-0.5 text-xs font-medium ${className}`}>
        {label}
      </span>
      {traceId && (
        <code className="font-mono text-xs text-zinc-500 break-all">{traceId}</code>
      )}
    </div>
  );
}

function passCount(side: "before" | "after") {
  return evalRun.cases.filter((c) => c[side].status === "pass").length;
}

export default function EvalsPage() {
  const total = evalRun.cases.length;
  const isPlaceholder = evalRun.cases.every(
    (c) => c.before.status === "pending" && c.after.status === "pending",
  );

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-col gap-8 px-4 py-12 sm:px-8">
      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">PRISM evals</h1>
        <p className="text-zinc-600 dark:text-zinc-400">
          Before/after results from PRISM &ldquo;Test your AI&rdquo;: where the agent broke, the
          fix, and the re-test on the same tests.
        </p>
      </header>

      {isPlaceholder && (
        <div className="rounded-lg border border-dashed border-zinc-300 p-4 text-sm text-zinc-600 dark:border-zinc-700 dark:text-zinc-400">
          Placeholder: no PRISM runs yet. Results will appear here once &ldquo;Test your AI&rdquo;
          has run against <code className="font-mono">/api/chat</code>. Edit{" "}
          <code className="font-mono">src/lib/evals.ts</code> to add them.
        </div>
      )}

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {(["before", "after"] as const).map((side) => (
          <div key={side} className="rounded-lg border border-zinc-200 p-4 dark:border-zinc-800">
            <div className="text-xs uppercase tracking-wide text-zinc-500">
              {side === "before" ? "Before" : "After"} ·{" "}
              <code className="font-mono normal-case">
                {side === "before" ? evalRun.beforeAgentId : evalRun.afterAgentId}
              </code>
            </div>
            <div className="mt-1 text-3xl font-semibold tabular-nums">
              {isPlaceholder ? "–" : `${passCount(side)}/${total}`}
            </div>
            <div className="text-sm text-zinc-500">tests passing</div>
          </div>
        ))}
      </section>

      <section className="overflow-x-auto rounded-lg border border-zinc-200 dark:border-zinc-800">
        <table className="w-full min-w-[560px] text-left text-sm">
          <thead className="bg-zinc-50 text-xs uppercase tracking-wide text-zinc-500 dark:bg-zinc-900">
            <tr>
              <th className="px-4 py-3 font-medium">Test</th>
              <th className="px-4 py-3 font-medium">Before</th>
              <th className="px-4 py-3 font-medium">After</th>
              <th className="px-4 py-3 font-medium">Fix</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
            {evalRun.cases.map((c) => (
              <tr key={c.id} className="align-top">
                <td className="px-4 py-3">
                  <div>{c.name}</div>
                  {c.source && <div className="text-xs text-zinc-500">Source: {c.source}</div>}
                </td>
                <td className="px-4 py-3">
                  <StatusBadge {...c.before} />
                </td>
                <td className="px-4 py-3">
                  <StatusBadge {...c.after} />
                </td>
                <td className="px-4 py-3 text-zinc-600 dark:text-zinc-400">{c.fix ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </main>
  );
}
