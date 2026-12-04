/**
 * Reads this project's results back out of PRISM for the /prism page.
 *
 * Two GET calls on PRISM's REST API, authenticated with `X-PRISMtrace-Key`:
 *   /api/stats?project_id=…                  project totals
 *   /api/traces?project_id=…&page=…          newest traces, with scores and flags
 *
 * These read endpoints are the ones PRISM's own dashboard calls; their response
 * bodies are not in the public docs. So every field is read defensively: a value
 * PRISM does not send is shown as missing, never guessed, and a body with no
 * trace list is reported as an error rather than as "no traces".
 */

const HOST = process.env.PRISM_HOST || "https://api.prism.blockconvey.com";
const DASHBOARD = "https://prism.blockconvey.com";
const PAGE_SIZE = 50;
const PAGES = 2;

/** A key with the `read` scope. The app's tracing key is usually ingest-only, so a separate one can be set. */
const readKey = () => process.env.PRISM_READ_KEY || process.env.PRISM_API_KEY;
export const prismReadConfigured = () => !!(readKey() && process.env.PRISM_PROJECT_ID);

export type PrismTrace = {
  id: string;
  url: string;
  createdAt: string | null;
  agentId: string | null;
  agentName: string | null;
  sessionId: string | null;
  model: string | null;
  latencyMs: number | null;
  costUsd: number | null;
  /** PRISM's automatic scores, 0–100. Null until PRISM has scored the trace. */
  quality: number | null;
  satisfaction: number | null;
  /** Flagged by a guardrail or by PRISM's review. */
  flagged: boolean;
  /** Stopped by a guardrail set to block. */
  blocked: boolean;
  /** Names of the guardrail rules that matched. */
  rules: string[];
  inputPreview: string | null;
  /** Sent by PRISM "Test your AI" rather than by a user or our seed run. */
  prismTest: boolean;
  /** Seed-run label we attach in trace metadata, e.g. "appetite_edge". */
  category: string | null;
};

export type AgentSummary = {
  agentId: string;
  traces: number;
  conversations: number;
  flagged: number;
  blocked: number;
  avgQuality: number | null;
  avgSatisfaction: number | null;
  avgLatencyMs: number | null;
  lastSeen: string | null;
};

export type PrismStats = {
  totalTraces: number | null;
  flagged: number | null;
  avgLatencyMs: number | null;
  avgSatisfaction: number | null;
  totalCostUsd: number | null;
};

export type PrismResults =
  | { state: "off" }
  | { state: "error"; message: string }
  | { state: "ok"; stats: PrismStats; traces: PrismTrace[]; agents: AgentSummary[]; sampleFull: boolean };

type Json = Record<string, unknown>;
const obj = (v: unknown): Json => (v && typeof v === "object" && !Array.isArray(v) ? (v as Json) : {});
const str = (v: unknown) => (typeof v === "string" && v.trim() ? v : null);
const num = (...vs: unknown[]) => {
  for (const v of vs) {
    const n = typeof v === "string" && v.trim() ? Number(v) : v;
    if (typeof n === "number" && Number.isFinite(n)) return n;
  }
  return null;
};
const avg = (ns: (number | null)[]) => {
  const xs = ns.filter((n): n is number => n !== null);
  return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
};

/** One trace from PRISM's list, or null if it has no id. */
export function normalizeTrace(raw: unknown): PrismTrace | null {
  const t = obj(raw);
  const id = str(t.id) ?? str(t.trace_id);
  if (!id) return null;
  const ev = obj(t.evaluation);
  const meta = obj(t.metadata);
  const flags = Array.isArray(t.guardrail_flags) ? t.guardrail_flags.map(obj) : [];
  return {
    id,
    url: `${DASHBOARD}/traces/${encodeURIComponent(id)}`,
    createdAt: str(t.created_at),
    agentId: str(t.agent_id) ?? str(meta.agent_id),
    agentName: str(t.agent_name) ?? str(meta.agent_name),
    sessionId: str(t.session_id) ?? str(meta.session_id),
    model: str(t.model),
    latencyMs: num(t.latency_ms),
    costUsd: num(t.cost_usd),
    quality: num(ev.response_quality, ev.quality_score, ev.quality, t.response_quality, t.quality_score, t.quality),
    satisfaction: num(ev.satisfaction_score, ev.compliance_score, ev.satisfaction, t.satisfaction_score, t.compliance_score, t.satisfaction),
    flagged: flags.length > 0 || ev.flag_for_review === true || t.flagged_for_review === true,
    blocked: flags.some((f) => f.action === "block"),
    rules: [...new Set(flags.map((f) => str(f.rule_name) ?? str(f.rule_type)).filter((r): r is string => !!r))],
    inputPreview: str(t.input_preview),
    prismTest: !!t.prism_test,
    category: str(meta.category),
  };
}

/** Per-version totals over the fetched traces: the before/after comparison once a fix ships under a new agent_id. */
export function summarizeAgents(traces: PrismTrace[]): AgentSummary[] {
  const groups = new Map<string, PrismTrace[]>();
  for (const t of traces) {
    const key = t.agentId ?? "(no agent_id)";
    groups.set(key, [...(groups.get(key) ?? []), t]);
  }
  return [...groups.entries()]
    .map(([agentId, ts]) => ({
      agentId,
      traces: ts.length,
      conversations: new Set(ts.map((t) => t.sessionId ?? t.id)).size,
      flagged: ts.filter((t) => t.flagged).length,
      blocked: ts.filter((t) => t.blocked).length,
      avgQuality: avg(ts.map((t) => t.quality)),
      avgSatisfaction: avg(ts.map((t) => t.satisfaction)),
      avgLatencyMs: avg(ts.map((t) => t.latencyMs)),
      lastSeen: ts.map((t) => t.createdAt).filter((d): d is string => !!d).sort().at(-1) ?? null,
    }))
    .sort((a, b) => a.agentId.localeCompare(b.agentId));
}

export function normalizeStats(raw: unknown): PrismStats {
  const s = obj(raw);
  return {
    totalTraces: num(s.visible_total_traces, s.total_traces),
    flagged: num(s.flagged_count, s.flagged_traces),
    avgLatencyMs: num(s.avg_latency_ms),
    avgSatisfaction: num(s.avg_satisfaction),
    totalCostUsd: num(s.total_cost_usd, s.total_cost),
  };
}

class PrismError extends Error {}

async function get(path: string, params: Record<string, string>): Promise<unknown> {
  const url = `${HOST}/api${path}?${new URLSearchParams({ project_id: process.env.PRISM_PROJECT_ID!, ...params })}`;
  const res = await fetch(url, { headers: { "X-PRISMtrace-Key": readKey()! }, cache: "no-store", signal: AbortSignal.timeout(8_000) });
  if (res.status === 401) throw new PrismError("PRISM rejected the API key (401). Check PRISM_READ_KEY.");
  if (res.status === 403) throw new PrismError("The PRISM key cannot read this project (403). Set PRISM_READ_KEY to a key with the read scope for this project.");
  if (!res.ok) throw new PrismError(`PRISM answered ${res.status} for ${path}.`);
  return res.json();
}

/** Never throws. Says plainly when PRISM is not configured, unreachable, or answered in a shape we cannot read. */
export async function fetchPrismResults(): Promise<PrismResults> {
  if (!prismReadConfigured()) return { state: "off" };
  try {
    const pages = Array.from({ length: PAGES }, (_, i) => get("/traces", { page: String(i + 1), page_size: String(PAGE_SIZE), include_review_flags: "true" }));
    // Totals are a bonus: without them the page still shows the traces.
    const [stats, ...bodies] = await Promise.all([get("/stats", {}).catch(() => null), ...pages]);

    const seen = new Set<string>();
    const traces: PrismTrace[] = [];
    for (const body of bodies) {
      const list = Array.isArray(body) ? body : obj(body).traces;
      if (!Array.isArray(list)) return { state: "error", message: "PRISM answered, but not with a list of traces. Its read API may have changed." };
      for (const t of list.map(normalizeTrace)) {
        if (t && !seen.has(t.id)) {
          seen.add(t.id);
          traces.push(t);
        }
      }
    }
    traces.sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""));
    return { state: "ok", stats: normalizeStats(stats), traces, agents: summarizeAgents(traces), sampleFull: traces.length >= PAGE_SIZE * PAGES };
  } catch (err) {
    if (err instanceof PrismError) return { state: "error", message: err.message };
    console.warn("PRISM read failed:", err instanceof Error ? err.message : err);
    return { state: "error", message: "Could not reach PRISM. The page retries on its own." };
  }
}
