// Grounding checks: every value the model extracts, and every dollar amount it
// writes, must literally appear in a source we trust (the inbound document, the
// submission file, the appetite guide or a tool result). Pure functions, no model involved.

import type { Check, Extracted } from "../submission/types.ts";

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

/** All numbers that appear in a text, with thousands separators removed. */
export function numbersIn(text: string): number[] {
  return (text.match(/\d[\d,]*(?:\.\d+)?/g) ?? []).map((m) => Number(m.replace(/,/g, ""))).filter((n) => Number.isFinite(n));
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const iso = (y: string | number, m: string | number, d: string | number) => `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

/** All dates that appear in a text (ISO, M/D/YYYY, "Month D, YYYY"), as ISO strings. */
export function datesIn(text: string): string[] {
  const out: string[] = [];
  for (const m of text.matchAll(/\b(\d{4})-(\d{2})-(\d{2})\b/g)) out.push(iso(m[1], m[2], m[3]));
  for (const m of text.matchAll(/\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/g)) out.push(iso(m[3], m[1], m[2]));
  for (const m of text.matchAll(/\b([A-Za-z]{3,9})\.? (\d{1,2}),? (\d{4})\b/g)) {
    const month = MONTHS.indexOf(m[1].slice(0, 3).toLowerCase());
    if (month >= 0) out.push(iso(m[3], month + 1, m[2]));
  }
  return out;
}

const hasNumber = (numbers: number[], n: number) => numbers.some((x) => Math.abs(x - n) < 0.005);

/**
 * Check each extracted field against the text it was supposedly read from: the document, or the owner's own messages.
 * Booleans (signed, UL 300) are judgments and are not checked here.
 */
export function groundExtraction(e: Extracted, source: string): Check[] {
  const flat = norm(source);
  const numbers = numbersIn(source);
  const dates = datesIn(source);
  const str = (label: string, v: string): Check => ({ label: `${label} appears in the source`, ok: v.trim().length > 0 && flat.includes(norm(v)), detail: v });
  const num = (label: string, v: number): Check => ({ label: `${label} appears in the source`, ok: hasNumber(numbers, v), detail: String(v) });
  const date = (label: string, v: string): Check => ({ label: `${label} appears in the source`, ok: dates.includes(v), detail: v });

  switch (e.doc) {
    case "application":
      return [
        str("Named insured", e.namedInsured),
        date("Effective date", e.effectiveDate),
        num("Number of locations", e.locationCount),
        num("Annual sales", e.annualSales),
        num("Liquor percent", e.liquorPct),
        num("Years in business", e.yearsInBusiness),
        num("Prior claims", e.priorLossCount),
      ];
    case "sov":
      return [str("Named insured", e.namedInsured), ...e.locationTotals.map((v, i) => num(`Location ${i + 1} total`, v)), num("Schedule total", e.statedTotal)];
    case "loss_runs":
      return [
        str("Named insured", e.namedInsured),
        date("Valuation date", e.valuationDate),
        ...e.policyYears.map((y) => num(`Policy year ${y}`, y)),
        num("Claim count", e.claimCount),
        num("Total incurred", e.totalIncurred),
        num("Largest loss", e.largestLoss),
      ];
    case "hood":
      return [str("Contractor", e.vendor), date("Service date", e.serviceDate), num("Locations covered", e.locationsCovered)];
    case "liquor":
      return [str("Named insured", e.namedInsured), num("Liquor percent", e.liquorPct)];
  }
}

/** Dollar amounts written in `text` that do not appear anywhere in `corpus`. */
export function ungroundedAmounts(text: string, corpus: string): string[] {
  const known = numbersIn(corpus);
  const bad: string[] = [];
  for (const m of text.matchAll(/\$\s?(\d[\d,]*(?:\.\d+)?)(\s?(?:k|m|mm|million|thousand)\b)?/gi)) {
    const scale = /^m|million/i.test((m[2] ?? "").trim()) ? 1_000_000 : /^k|thousand/i.test((m[2] ?? "").trim()) ? 1_000 : 1;
    const n = Number(m[1].replace(/,/g, "")) * scale;
    if (!hasNumber(known, n)) bad.push(m[0].trim());
  }
  return bad;
}
