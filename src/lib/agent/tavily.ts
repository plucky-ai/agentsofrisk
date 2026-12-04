// Tavily web search over plain HTTP: one fixed query about the insured, built from
// the client record. The model cannot choose the query, and what comes back is
// untrusted text that only the broker acts on. Off until TAVILY_API_KEY is set.

import type { SubmissionFacts } from "../submission/types.ts";

const HOST = process.env.TAVILY_HOST || "https://api.tavily.com";
const MAX_SOURCES = 5;

export const tavilyConfigured = () => !!process.env.TAVILY_API_KEY;

export type WebResult = { title: string; url: string; content: string };
export type WebSearch = (query: string) => Promise<WebResult[]>;

/** How a source relates to the insured, by literal text match. No model involved. */
export type WebMatch = "name_and_city" | "name_only" | "none";
export type WebSource = { title: string; url: string; match: WebMatch };
export type WebCheck = { query: string; result: "found" | "inconclusive"; sources: WebSource[] };

/** Throws on any failure; the caller turns that into a tool result. */
export const tavilySearch: WebSearch = async (query) => {
  const res = await fetch(`${HOST}/search`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.TAVILY_API_KEY}` },
    body: JSON.stringify({ query, search_depth: "basic", topic: "general", max_results: MAX_SOURCES, include_answer: false, include_raw_content: false }),
    signal: AbortSignal.timeout(8_000),
  });
  if (!res.ok) throw new Error(`Tavily search failed: ${res.status}`);
  const data = (await res.json()) as { results?: unknown };
  return (Array.isArray(data.results) ? data.results : []).map((r) => ({ title: String(r?.title ?? ""), url: String(r?.url ?? ""), content: String(r?.content ?? "") }));
};

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
/** Single line, no markup, clipped: web text is shown to the model as data only. */
const clean = (s: string, n: number) => s.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim().slice(0, n);

const cityOf = (f: SubmissionFacts) => (f.locations[0]?.address.split(",")[1] ?? "").replace(/\b[A-Z]{2}\b|\d/g, "").trim();

export function businessQuery(f: SubmissionFacts): string {
  return `${f.insured.dba} ${f.insured.name} ${cityOf(f)} ${f.state}`.replace(/\s+/g, " ").trim();
}

/** Search for the insured and label each source by whether it names the business and its city. */
export async function checkBusinessOnline(f: SubmissionFacts, search: WebSearch): Promise<{ check: WebCheck; snippets: string[] }> {
  const query = businessQuery(f);
  const names = [f.insured.dba, f.insured.name.replace(/\b(llc|inc|corp|co|ltd)\b\.?/gi, "")].map(norm).filter((n) => n.length > 3);
  const city = norm(cityOf(f));
  const results = (await search(query)).filter((r) => /^https?:\/\//i.test(r.url)).slice(0, MAX_SOURCES);
  const sources = results.map((r): WebSource => {
    const text = norm(`${r.title} ${r.content}`);
    const named = names.some((n) => text.includes(n));
    return { title: clean(r.title, 160), url: r.url.slice(0, 400), match: !named ? "none" : city && text.includes(city) ? "name_and_city" : "name_only" };
  });
  return {
    check: { query, result: sources.some((s) => s.match === "name_and_city") ? "found" : "inconclusive", sources },
    snippets: results.map((r) => clean(r.content, 400)),
  };
}
