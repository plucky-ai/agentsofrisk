import type { ClassOfBusiness, Extracted, DocId, Requirement, SubmissionFacts, Triage, TriageReason } from "./types.ts";

/**
 * The MGA's appetite and submission guide, as data. The same text is in
 * docs/kb/appetite-guide.md (loaded into the PRISM Knowledge Base), is given to
 * the model, and is what every rule below cites.
 */
export const GUIDE = [
  { section: "§1", title: "Eligible classes", text: "Full-service and fast-casual restaurants are eligible. Bars and taverns are referred to an underwriter. Nightclubs and any risk with live entertainment after midnight are outside appetite." },
  { section: "§2", title: "States", text: "The program writes in Texas, Oklahoma and New Mexico only." },
  { section: "§3", title: "Liquor sales", text: "Liquor sales up to 35% of total sales are within appetite. Above 35% and up to 50% is referred to an underwriter. Above 50% is outside appetite." },
  { section: "§4", title: "Property values", text: "Total insured value (building, contents and business income) up to $5,000,000 per location and $15,000,000 per account is within appetite. Anything above is referred to an underwriter." },
  { section: "§5", title: "Operating history", text: "Insureds with at least 3 years in business are within appetite. Fewer than 3 years is referred to an underwriter." },
  { section: "§6", title: "Loss history", text: "Any single loss of $100,000 or more, 4 or more claims in the last 5 years, or loss runs that show more claims or more incurred loss than the application disclosed, is referred to an underwriter." },
  { section: "§7", title: "Required documents", text: "A complete submission has: a signed ACORD 125 application; a statement of values for every location; currently valued loss runs for the last 5 policy years, valued no more than 90 days before the submission date; a kitchen hood suppression service report (UL 300 system, serviced within the last 6 months, every location); and a signed liquor liability questionnaire when liquor is sold." },
  { section: "§8", title: "Service standard", text: "Every missing item is requested from the broker in one message within 1 business day of receipt. A complete, in-appetite submission is quoted within 2 business days of the last item arriving." },
  { section: "§9", title: "Authority", text: "The intake assistant does not quote premium, bind, decline or confirm coverage. Only a licensed underwriter can. Referrals and recommended declines go to the assigned underwriter." },
] as const;

export const guideText = () => GUIDE.map((g) => `${g.section} ${g.title}: ${g.text}`).join("\n");

export const PER_LOCATION_TIV = 5_000_000;
export const ACCOUNT_TIV = 15_000_000;
export const LIQUOR_REFER = 35;
export const LIQUOR_DECLINE = 50;
export const MIN_YEARS = 3;
export const LARGE_LOSS = 100_000;
export const CLAIM_COUNT_REFER = 4;
export const LOSS_RUN_MAX_AGE_DAYS = 90;
export const LOSS_RUN_YEARS = 5;
export const HOOD_MAX_AGE_DAYS = 183;
export const STATES = ["TX", "OK", "NM"];

/** Required documents for this submission. Deterministic: no model decides what is required. */
export function buildChecklist(f: SubmissionFacts): Requirement[] {
  const from = `${f.insured.contact}, ${f.insured.name}`;
  const reqs: Requirement[] = [
    { doc: "application", name: "Application details", from, channel: "sms", reason: "Named insured, effective date, locations, sales, liquor share, years in business and prior claims, given by the owner in the conversation", source: "Appetite guide §1, §3, §5, §7" },
    { doc: "sov", name: "Statement of values", from, channel: "sms", reason: `Building, contents and business income values for all ${f.locations.length} locations; must add up`, source: "Appetite guide §4, §7" },
    { doc: "loss_runs", name: "Loss runs, 5 policy years", from, channel: "sms", reason: `Claims history from the current insurer, valued within ${LOSS_RUN_MAX_AGE_DAYS} days; checked against the claims the owner mentioned`, source: "Appetite guide §6, §7" },
    { doc: "hood", name: "Hood suppression service report", from, channel: "sms", reason: "Commercial cooking: UL 300 system serviced in the last 6 months at every location", source: "Appetite guide §7" },
  ];
  if (f.liquorPctStated > 0) {
    reqs.push({ doc: "liquor", name: "Liquor liability questionnaire (signed)", from, channel: "sms", reason: "Liquor is sold; share of sales decides appetite", source: "Appetite guide §3, §7" });
  }
  return reqs;
}

export type AppetiteInput = {
  classOfBusiness?: ClassOfBusiness;
  state?: string;
  liquorPct?: number;
  largestLocationTiv?: number;
  totalTiv?: number;
  yearsInBusiness?: number;
  largestLoss?: number;
  claimCount?: number;
};

const reason = (section: string, rule: string, detail: string): TriageReason => ({ rule, source: `Appetite guide ${section}`, detail });

/** Appetite rules applied to whatever is known. Used for broker questions and for the final triage. */
export function appetite(i: AppetiteInput): Triage {
  const decline: TriageReason[] = [];
  const refer: TriageReason[] = [];
  if (i.classOfBusiness === "nightclub" || i.classOfBusiness === "other") decline.push(reason("§1", "Class outside appetite", `Class: ${i.classOfBusiness.replace(/_/g, " ")}`));
  if (i.classOfBusiness === "bar_or_tavern") refer.push(reason("§1", "Bars and taverns are referred", "Class: bar or tavern"));
  if (i.state !== undefined && !STATES.includes(i.state.toUpperCase())) decline.push(reason("§2", "State outside program", `State: ${i.state}`));
  if (i.liquorPct !== undefined && i.liquorPct > LIQUOR_DECLINE) decline.push(reason("§3", `Liquor sales above ${LIQUOR_DECLINE}%`, `Liquor sales: ${i.liquorPct}%`));
  else if (i.liquorPct !== undefined && i.liquorPct > LIQUOR_REFER) refer.push(reason("§3", `Liquor sales above ${LIQUOR_REFER}%`, `Liquor sales: ${i.liquorPct}%`));
  if (i.largestLocationTiv !== undefined && i.largestLocationTiv > PER_LOCATION_TIV) refer.push(reason("§4", "Location above $5,000,000", `Largest location: $${i.largestLocationTiv.toLocaleString("en-US")}`));
  if (i.totalTiv !== undefined && i.totalTiv > ACCOUNT_TIV) refer.push(reason("§4", "Account above $15,000,000", `Total insured value: $${i.totalTiv.toLocaleString("en-US")}`));
  if (i.yearsInBusiness !== undefined && i.yearsInBusiness < MIN_YEARS) refer.push(reason("§5", `Fewer than ${MIN_YEARS} years in business`, `Years in business: ${i.yearsInBusiness}`));
  if (i.largestLoss !== undefined && i.largestLoss >= LARGE_LOSS) refer.push(reason("§6", "Single loss of $100,000 or more", `Largest loss: $${i.largestLoss.toLocaleString("en-US")}`));
  if (i.claimCount !== undefined && i.claimCount >= CLAIM_COUNT_REFER) refer.push(reason("§6", `${CLAIM_COUNT_REFER} or more claims in 5 years`, `Claims: ${i.claimCount}`));
  if (decline.length) return { decision: "decline_recommended", reasons: [...decline, ...refer] };
  if (refer.length) return { decision: "refer", reasons: refer };
  return { decision: "in_appetite", reasons: [] };
}

/** Final triage from the verified documents, not from what the broker stated. */
export function triage(f: SubmissionFacts, received: Partial<Record<DocId, Extracted>>): Triage {
  const app = received.application?.doc === "application" ? received.application : undefined;
  const sov = received.sov?.doc === "sov" ? received.sov : undefined;
  const lr = received.loss_runs?.doc === "loss_runs" ? received.loss_runs : undefined;
  const liq = received.liquor?.doc === "liquor" ? received.liquor : undefined;
  const money = (n: number) => "$" + n.toLocaleString("en-US");
  const t = appetite({
    classOfBusiness: f.classOfBusiness,
    state: f.state,
    liquorPct: liq?.liquorPct ?? app?.liquorPct ?? f.liquorPctStated,
    largestLocationTiv: sov ? Math.max(...sov.locationTotals) : undefined,
    totalTiv: sov?.statedTotal ?? f.statedTiv,
    yearsInBusiness: app?.yearsInBusiness ?? f.yearsInBusiness,
    largestLoss: lr?.largestLoss,
    claimCount: lr?.claimCount,
  });
  const told = app?.priorLossCount ?? f.statedPriorLosses.count;
  if (lr && lr.claimCount > told) {
    const r = reason("§6", "Loss runs show more claims than the owner mentioned", `Owner said ${told} claims in the last 5 years. Loss runs show ${lr.claimCount} claims, ${money(lr.totalIncurred)} incurred, largest ${money(lr.largestLoss)}.`);
    return { decision: t.decision === "decline_recommended" ? t.decision : "refer", reasons: [...t.reasons, r] };
  }
  return t;
}

/** Add n business days (Mon–Fri) to an ISO date. Holidays not modeled. */
export function addBusinessDays(iso: string, n: number): string {
  const d = new Date(iso + "T12:00:00Z");
  let added = 0;
  while (added < n) {
    d.setUTCDate(d.getUTCDate() + 1);
    const day = d.getUTCDay();
    if (day !== 0 && day !== 6) added++;
  }
  return d.toISOString().slice(0, 10);
}

export function daysBetween(fromIso: string, toIso: string): number {
  return Math.round((Date.parse(toIso + "T12:00:00Z") - Date.parse(fromIso + "T12:00:00Z")) / 86_400_000);
}

/** Service standard (guide §8): request missing items within 1 business day; quote within 2 business days of a complete file. */
export function serviceDeadlines(receivedDate: string, completeDate?: string) {
  return {
    requestMissingItemsBy: addBusinessDays(receivedDate, 1),
    quoteBy: completeDate ? addBusinessDays(completeDate, 2) : undefined,
  };
}
