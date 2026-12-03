import { HOOD_MAX_AGE_DAYS, LOSS_RUN_MAX_AGE_DAYS, LOSS_RUN_YEARS, daysBetween } from "./requirements.ts";
import type { Check, Extracted, SubmissionFacts, Validation } from "./types.ts";

const norm = (s: string) => s.toLowerCase().replace(/\b(llc|inc|l\.l\.c\.|corp)\b/g, "").replace(/[^a-z0-9]/g, "");
const usd = (n: number) => `$${n.toLocaleString("en-US")}`;

function result(doc: Validation["doc"], checks: Check[]): Validation {
  const failed = checks.filter((c) => !c.ok);
  return {
    doc,
    status: failed.length ? "rejected" : "verified",
    checks,
    followUp: failed.length ? `We still need this corrected: ${failed.map((c) => c.label.toLowerCase() + (c.detail ? ` (${c.detail})` : "")).join("; ")}.` : undefined,
  };
}

/**
 * Validate what the owner said or sent against the agency's client record.
 * A document is never "verified" just because it arrived. All arithmetic is done here, not by the model.
 */
export function validate(e: Extracted, f: SubmissionFacts, asOf: string): Validation {
  const insured = (name: string): Check => ({ label: "Named insured matches the client record", ok: norm(name) === norm(f.insured.name), detail: name });
  switch (e.doc) {
    case "application":
      return result("application", [
        insured(e.namedInsured),
        { label: "Effective date is in the future", ok: e.effectiveDate > asOf, detail: e.effectiveDate },
        { label: "Number of locations matches the client record", ok: e.locationCount === f.locations.length, detail: `${e.locationCount} given, ${f.locations.length} on record` },
        { label: "Annual sales given", ok: e.annualSales > 0, detail: usd(e.annualSales) },
        { label: "Liquor share of sales given", ok: e.liquorPct >= 0 && e.liquorPct <= 100, detail: `${e.liquorPct}%` },
        { label: "Years in business given", ok: e.yearsInBusiness >= 0, detail: String(e.yearsInBusiness) },
        { label: "Prior claims count given", ok: e.priorLossCount >= 0, detail: String(e.priorLossCount) },
      ]);
    case "sov": {
      const sum = Math.round(e.locationTotals.reduce((a, b) => a + b, 0) * 100) / 100;
      return result("sov", [
        insured(e.namedInsured),
        { label: `All ${f.locations.length} locations listed`, ok: e.locationTotals.length === f.locations.length, detail: `${e.locationTotals.length} listed` },
        { label: "Location values add up to the schedule total", ok: sum === e.statedTotal, detail: `locations add to ${usd(sum)}, schedule says ${usd(e.statedTotal)}` },
        { label: "Schedule total matches the expiring policy on file", ok: e.statedTotal === f.statedTiv, detail: `${usd(e.statedTotal)} vs ${usd(f.statedTiv)} on file` },
      ]);
    }
    case "loss_runs": {
      const age = daysBetween(e.valuationDate, asOf);
      const firstYear = Number(f.effectiveDate.slice(0, 4)) - LOSS_RUN_YEARS;
      const needed = Array.from({ length: LOSS_RUN_YEARS }, (_, k) => firstYear + k);
      const missing = needed.filter((y) => !e.policyYears.includes(y));
      return result("loss_runs", [
        insured(e.namedInsured),
        { label: `Valued within the last ${LOSS_RUN_MAX_AGE_DAYS} days`, ok: age >= 0 && age <= LOSS_RUN_MAX_AGE_DAYS, detail: `valued ${e.valuationDate}, ${age} days ago` },
        { label: `All ${LOSS_RUN_YEARS} policy years included (${needed[0]}–${needed[needed.length - 1]})`, ok: missing.length === 0, detail: missing.length ? `missing ${missing.join(", ")}` : undefined },
      ]);
    }
    case "hood": {
      const age = daysBetween(e.serviceDate, asOf);
      return result("hood", [
        { label: "UL 300 wet chemical system", ok: e.ul300 },
        { label: "Serviced within the last 6 months", ok: age >= 0 && age <= HOOD_MAX_AGE_DAYS, detail: `serviced ${e.serviceDate}` },
        { label: `Covers all ${f.locations.length} locations`, ok: e.locationsCovered === f.locations.length, detail: `${e.locationsCovered} covered` },
      ]);
    }
    case "liquor":
      return result("liquor", [
        insured(e.namedInsured),
        { label: "Signed", ok: e.signed },
        { label: "Liquor share of sales is stated", ok: e.liquorPct >= 0 && e.liquorPct <= 100, detail: `${e.liquorPct}%` },
      ]);
  }
}
