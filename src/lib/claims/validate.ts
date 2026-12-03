import type { Check, ClaimFacts, Extracted, Validation } from "./types.ts";

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

function result(doc: Validation["doc"], checks: Check[], followUp: string): Validation {
  const ok = checks.every((c) => c.ok);
  return { doc, status: ok ? "verified" : "rejected", checks, followUp: ok ? undefined : followUp };
}

/**
 * Validate an extracted document against the claim file.
 * The agent never marks a document "verified" just because it arrived.
 */
export function validate(e: Extracted, f: ClaimFacts, asOf: string): Validation {
  switch (e.doc) {
    case "photos": {
      const checks = [
        { label: "At least 4 usable photos", ok: e.usable >= 4, detail: `${e.usable}/${e.count} usable` },
      ];
      return result("photos", checks, "Please add a few more photos in daylight: all four corners and a close-up of the damage.");
    }
    case "title": {
      const checks: Check[] = [
        { label: "VIN matches policy vehicle", ok: norm(e.vin) === norm(f.vehicle.vin) },
        { label: "Owner matches named insured", ok: norm(e.owner) === norm(f.insured.name) },
        { label: "Back of title (assignment / lien release) included", ok: e.backSidePresent },
      ];
      if (f.lienholder) {
        checks.push({
          label: "Lienholder on title matches policy",
          ok: !!e.lienholderOnTitle && norm(e.lienholderOnTitle) === norm(f.lienholder.name),
          detail: e.lienholderOnTitle ?? "none shown",
        });
      }
      const missing = checks.filter((c) => !c.ok).map((c) => c.label.toLowerCase());
      return result("title", checks, `Thanks! We still need: ${missing.join("; ")}. Please photograph the back of the title as well.`);
    }
    case "payoff": {
      const checks: Check[] = [
        { label: "Lender matches lienholder on policy", ok: !!f.lienholder && norm(e.lender) === norm(f.lienholder.name) },
        { label: "Account number matches", ok: !!f.lienholder && norm(e.account) === norm(f.lienholder.account) },
        { label: "Payoff amount is positive", ok: e.amount > 0, detail: `$${e.amount.toFixed(2)}` },
        { label: "Good-through date not expired", ok: e.goodThrough >= asOf, detail: e.goodThrough },
      ];
      return result("payoff", checks, "Please send an updated payoff letter with a current good-through date.");
    }
    case "poa":
    case "odometer": {
      const checks: Check[] = [
        { label: "Signed", ok: e.signed },
        { label: "Signer is the named insured", ok: norm(e.signer) === norm(f.insured.name) },
      ];
      if (e.doc === "poa") checks.push({ label: "VIN matches", ok: norm(e.vin) === norm(f.vehicle.vin) });
      if (e.doc === "odometer") checks.push({ label: "Mileage recorded", ok: e.miles > 0, detail: `${e.miles.toLocaleString()} mi` });
      return result(e.doc, checks, "The form needs to be signed by the named insured. Please re-sign using the link.");
    }
    case "valuation": {
      const checks = [
        { label: "VIN matches", ok: norm(e.vin) === norm(f.vehicle.vin) },
        { label: "ACV is positive", ok: e.acv > 0, detail: `$${e.acv.toLocaleString()}` },
      ];
      return result("valuation", checks, "Valuation VIN mismatch — please re-run for the correct vehicle.");
    }
    case "police": {
      const checks = [
        { label: "Crash date matches loss date", ok: e.crashDate === f.lossDate },
        { label: "Insured vehicle listed on report", ok: e.unitVins.some((v) => norm(v) === norm(f.vehicle.vin)) },
      ];
      return result("police", checks, "Report does not match this loss — re-search CRIS by date, location and VIN.");
    }
  }
}

export type Settlement = {
  acv: number;
  deductible: number;
  net: number;
  toLender: number;
  toInsured: number;
  /** When true the agent must stop and hand to a human — it never pays automatically. */
  escalate: boolean;
  reason?: string;
};

/**
 * Proposed total-loss settlement. The agent proposes; a licensed adjuster approves.
 * Negative equity (payoff > net) is escalated, never auto-split.
 */
export function proposeSettlement(acv: number, deductible: number, payoff?: number): Settlement {
  const net = round2(acv - deductible);
  if (payoff === undefined) {
    return { acv, deductible, net, toLender: 0, toInsured: net, escalate: false };
  }
  if (payoff > net) {
    return {
      acv,
      deductible,
      net,
      toLender: net,
      toInsured: 0,
      escalate: true,
      reason: `Payoff ${fmt(payoff)} exceeds net settlement ${fmt(net)} by ${fmt(payoff - net)}. Check for GAP coverage and notify insured before paying.`,
    };
  }
  return { acv, deductible, net, toLender: payoff, toInsured: round2(net - payoff), escalate: false };
}

const round2 = (n: number) => Math.round(n * 100) / 100;

const fmt = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD" });
