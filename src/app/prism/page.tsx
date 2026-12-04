import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";

import { LiveRefresh } from "@/components/LiveRefresh";
import { SiteFooter, SiteHeader } from "@/components/site";
import { fetchPrismResults, type AgentSummary, type PrismTrace } from "@/lib/prism/results";

export const metadata: Metadata = {
  title: "Live PRISM results",
  description: "Live traces, scores and flags for the agency quote intake agent, read from PRISM.",
};

const REFRESH_SECONDS = 30;

const dash = "–";
const int = (n: number | null) => (n === null ? dash : Math.round(n).toLocaleString("en-US"));
const score = (n: number | null) => (n === null ? dash : String(Math.round(n)));
const seconds = (ms: number | null) => (ms === null ? dash : `${(ms / 1000).toFixed(1)}s`);
const usd = (n: number | null) => (n === null ? dash : `$${n.toFixed(2)}`);
const utc = (iso: string | null, opts: Intl.DateTimeFormatOptions) => {
  const d = iso ? new Date(iso) : null;
  return d && !Number.isNaN(d.getTime()) ? new Intl.DateTimeFormat("en-US", { timeZone: "UTC", hour12: false, ...opts }).format(d) : dash;
};
const when = (iso: string | null) => utc(iso, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });

function Notice({ children }: { children: React.ReactNode }) {
  return <p className="pb-small mt-12 max-w-[44em] border-l-2 border-[var(--mark)] pl-4">{children}</p>;
}

function Tile({ label, value, note, dark }: { label: string; value: string; note?: string; dark?: boolean }) {
  return (
    <div className={dark ? "pb-dark p-6 sm:p-7" : "pb-card p-6 sm:p-7"}>
      <div className={`text-[14px] font-medium ${dark ? "text-white/60" : "text-[var(--ink-3)]"}`}>{label}</div>
      <div className="mt-3 text-[40px] leading-none font-semibold tracking-[-0.04em] tabular-nums">{value}</div>
      {note && <div className={`mt-2 text-[14px] ${dark ? "text-white/70" : "text-[var(--ink-2)]"}`}>{note}</div>}
    </div>
  );
}

function Status({ trace }: { trace: PrismTrace }) {
  const [label, dot] = trace.blocked ? ["Blocked", "bg-[var(--mark)]"] : trace.flagged ? ["Flagged", "bg-[#c9a227]"] : trace.quality === null ? ["Not scored", "bg-[#c4c4c2]"] : ["Clean", "bg-[#1f8a4c]"];
  return (
    <span className="inline-flex w-fit items-center gap-2 rounded-full border border-[var(--rule-2)] bg-white px-3 py-1 text-[13px] font-medium whitespace-nowrap text-[var(--ink)]">
      <span aria-hidden className={`size-1.5 rounded-full ${dot}`} />
      {label}
    </span>
  );
}

function Versions({ agents }: { agents: AgentSummary[] }) {
  return (
    <section className="mt-16 sm:mt-20">
      <h2 className="pb-h3">By agent version</h2>
      <p className="pb-small mt-2 max-w-[44em]">
        Each fix ships under a new <code className="font-mono text-[13px]">agent_id</code>, so the versions can be compared on the same tests.
        {agents.length < 2 && " Only one version has traces so far."}
      </p>
      <div className="mt-8 overflow-x-auto">
        <table className="pb-rows min-w-[720px]">
          <thead>
            <tr>
              <th>Version</th>
              <th>Traces</th>
              <th>Conversations</th>
              <th>Flagged</th>
              <th>Quality</th>
              <th>Satisfaction</th>
              <th>Latency</th>
              <th>Last trace (UTC)</th>
            </tr>
          </thead>
          <tbody>
            {agents.map((a) => (
              <tr key={a.agentId}>
                <td>
                  <code className="font-mono text-[14px]">{a.agentId}</code>
                </td>
                <td className="tabular-nums">{a.traces}</td>
                <td className="tabular-nums">{a.conversations}</td>
                <td className="tabular-nums">
                  {a.flagged}
                  {a.blocked > 0 && ` (${a.blocked} blocked)`}
                </td>
                <td className="tabular-nums">{score(a.avgQuality)}</td>
                <td className="tabular-nums">{score(a.avgSatisfaction)}</td>
                <td className="tabular-nums">{seconds(a.avgLatencyMs)}</td>
                <td className="whitespace-nowrap">{when(a.lastSeen)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Traces({ traces }: { traces: PrismTrace[] }) {
  return (
    <section className="mt-16 sm:mt-20">
      <h2 className="pb-h3">Latest traces</h2>
      <p className="pb-small mt-2 max-w-[44em]">One trace per agent turn, newest first. Each id opens the full trace in PRISM (sign-in required). All conversations are synthetic.</p>
      <div className="mt-8 overflow-x-auto">
        <table className="pb-rows min-w-[860px]">
          <thead>
            <tr>
              <th>Trace</th>
              <th>Result</th>
              <th>What was asked</th>
              <th>Quality</th>
              <th>Latency</th>
              <th>Time (UTC)</th>
            </tr>
          </thead>
          <tbody>
            {traces.map((t) => (
              <tr key={t.id}>
                <td>
                  <a className="font-mono text-[14px] hover:underline" href={t.url} target="_blank" rel="noreferrer">
                    {t.id.slice(0, 8)}
                  </a>
                  <div className="mt-1 font-mono text-xs font-normal text-[var(--ink-3)]">{t.agentId ?? dash}</div>
                </td>
                <td>
                  <Status trace={t} />
                  {t.rules.length > 0 && <div className="mt-1.5 text-[13px] text-[var(--ink-3)]">{t.rules.join(", ")}</div>}
                </td>
                <td className="max-w-[26em]">
                  <span className="line-clamp-2 text-[15px]">{t.inputPreview ?? dash}</span>
                  {(t.prismTest || t.category) && <div className="mt-1 text-[13px] text-[var(--ink-3)]">{t.prismTest ? "PRISM test" : `Seed: ${t.category!.replace(/_/g, " ")}`}</div>}
                </td>
                <td className="tabular-nums">{score(t.quality)}</td>
                <td className="tabular-nums">{seconds(t.latencyMs)}</td>
                <td className="whitespace-nowrap">{when(t.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

async function Results() {
  // Read at request time, on every request: nothing here is prerendered or cached.
  await connection();
  const r = await fetchPrismResults();
  const stamp = utc(new Date().toISOString(), { hour: "2-digit", minute: "2-digit", second: "2-digit" });

  if (r.state === "off") {
    return (
      <Notice>
        PRISM is not connected on this deployment. Set <code className="font-mono text-[13px]">PRISM_PROJECT_ID</code> and <code className="font-mono text-[13px]">PRISM_READ_KEY</code> (a PRISM API key with the read scope) and this page fills in.
      </Notice>
    );
  }
  if (r.state === "error") {
    return (
      <>
        <LiveRefresh seconds={REFRESH_SECONDS} />
        <Notice>
          {r.message} Last tried {stamp} UTC.
        </Notice>
      </>
    );
  }

  const { stats, traces, agents } = r;
  const flaggedShown = traces.filter((t) => t.flagged).length;
  const scored = traces.filter((t) => t.quality !== null);
  const avgQuality = scored.length ? scored.reduce((n, t) => n + t.quality!, 0) / scored.length : null;
  const shown = `latest ${traces.length} traces`;

  return (
    <>
      <LiveRefresh seconds={REFRESH_SECONDS} />
      <p className="pb-small mt-8 flex items-center gap-2.5">
        <span aria-hidden className="size-2 rounded-full bg-[#1f8a4c]" />
        Read from PRISM at {stamp} UTC. Refreshes every {REFRESH_SECONDS} seconds.
      </p>

      {traces.length === 0 ? (
        <Notice>
          PRISM has no traces for this project yet.{" "}
          <Link className="pb-link" href="/seed">
            Run the test conversations
          </Link>{" "}
          or talk to the live agent, and they appear here.
        </Notice>
      ) : (
        <>
          <section className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            <Tile dark label="Traces in PRISM" value={int(stats.totalTraces ?? traces.length)} note={stats.totalTraces === null ? shown : stats.totalCostUsd !== null ? `${usd(stats.totalCostUsd)} model cost` : undefined} />
            <Tile label="Flagged" value={int(stats.flagged ?? flaggedShown)} note={stats.flagged === null ? `of the ${shown}` : "by a guardrail or PRISM's review"} />
            <Tile label="Response quality" value={score(avgQuality)} note={scored.length ? `out of 100, ${scored.length} scored of the ${shown}` : "not scored yet"} />
            <Tile label="Latency" value={seconds(stats.avgLatencyMs ?? null)} note={stats.avgSatisfaction !== null ? `satisfaction ${score(stats.avgSatisfaction)} of 100` : "average per turn"} />
          </section>
          <Versions agents={agents} />
          <Traces traces={traces} />
        </>
      )}
    </>
  );
}

export default function PrismPage() {
  return (
    <>
      <SiteHeader />
      <main className="pb-container pt-20 pb-24 sm:pt-28 sm:pb-36">
        <p className="pb-label rise">Proven reliability</p>
        <h1 className="pb-h2 rise mt-3 max-w-[18ch]">Every turn the agent takes, scored live in PRISM.</h1>
        <p className="pb-lede rise rise-2 mt-5 max-w-[32em]">
          This page reads straight from PRISM: each model call and tool call the intake agent makes is traced, scored and checked against guardrails, and the results show up here as they land.
        </p>
        <p className="pb-small rise rise-2 mt-6">
          <Link className="pb-link" href="/evals">
            Before and after each fix <span aria-hidden="true">→</span>
          </Link>
        </p>
        <Suspense fallback={<p className="pb-small mt-12">Reading from PRISM…</p>}>
          <Results />
        </Suspense>
      </main>
      <SiteFooter />
    </>
  );
}
