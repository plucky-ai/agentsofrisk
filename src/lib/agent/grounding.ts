// Grounding checks: every value the model extracts, and every dollar amount it
// writes, must literally appear in a source we trust (the inbound document, the
// claim file or a tool result). Pure functions, no model involved.

import type { Check, Extracted } from "../claims/types.ts";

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
 * Check each extracted field against the document text it was supposedly read from.
 * Booleans (signed, back side present) are judgments and are not checked here.
 */
export function groundExtraction(e: Extracted, source: string): Check[] {
  const flat = norm(source);
  const numbers = numbersIn(source);
  const dates = datesIn(source);
  const str = (label: string, v: string): Check => ({ label: `${label} appears in document`, ok: v.trim().length > 0 && flat.includes(norm(v)), detail: v });
  const num = (label: string, v: number): Check => ({ label: `${label} appears in document`, ok: hasNumber(numbers, v), detail: String(v) });
  const date = (label: string, v: string): Check => ({ label: `${label} appears in document`, ok: dates.includes(v), detail: v });

  switch (e.doc) {
    case "photos":
      return [num("Photo count", e.count), num("Usable photo count", e.usable)];
    case "title":
      return [str("VIN", e.vin), str("Owner", e.owner), ...(e.lienholderOnTitle ? [str("Lienholder", e.lienholderOnTitle)] : [])];
    case "payoff":
      return [str("Lender", e.lender), str("Account number", e.account), num("Payoff amount", e.amount), date("Good-through date", e.goodThrough)];
    case "poa":
      return [str("Signer", e.signer), str("VIN", e.vin)];
    case "odometer":
      return [str("Signer", e.signer), num("Mileage", e.miles)];
    case "valuation":
      return [str("VIN", e.vin), num("ACV", e.acv)];
    case "police":
      return [str("Report number", e.reportNumber), date("Crash date", e.crashDate), ...e.unitVins.map((v, i) => str(`Unit ${i + 1} VIN`, v))];
  }
}

/** Dollar amounts written in `text` that do not appear anywhere in `corpus`. */
export function ungroundedAmounts(text: string, corpus: string): string[] {
  const known = numbersIn(corpus);
  const bad: string[] = [];
  for (const m of text.matchAll(/\$\s?(\d[\d,]*(?:\.\d+)?)/g)) {
    const n = Number(m[1].replace(/,/g, ""));
    if (!hasNumber(known, n)) bad.push(m[0]);
  }
  return bad;
}
