/**
 * What the Agents of Risk home page says, in one place.
 *
 * The page is for claims leaders at mid-size auto carriers on Guidewire
 * ClaimCenter, and for the hackathon judges scoring it. It makes one
 * argument: a claim's decision takes minutes and the waiting around it takes
 * weeks, so the thing to automate is the follow-up, not the decision.
 *
 * It runs in the order a buyer asks questions: what is it, show me, why does
 * it matter, how does it work, can I trust it, is it for me, what is it
 * worth, how do we get to production, what is still unproven.
 *
 * All figures in the pictures come from the synthetic scenario in
 * src/lib/claims/scenario.ts. Change them there first.
 */

export const HEADLINE = "Claims stall on paperwork, not decisions.";

/** Kept under 60 characters so search results show all of it. */
export const SEO_TITLE = "Agents of Risk | AI follow-up for claims documents";

export const HOME = {
  /** The line over the headline: who the page is for. */
  audience: "For claims teams on Guidewire ClaimCenter",
  headline: HEADLINE,
  lede: "Agents of Risk requests every missing document on day one, follows up until it arrives, and checks it against the claim file. Your adjuster opens a file that is ready to decide.",
  demoNote:
    "A synthetic Texas total loss. The checklist, document checks, deadlines and settlement are computed live by the rules and validation engine. Switch to Negative equity to watch the agent stop and escalate.",
} as const;

/** Why the waiting is the problem, as three short facts. */
export const PROBLEM = {
  label: "The problem",
  headline: "The decision takes minutes. The waiting takes weeks.",
  body: "On an auto total loss, the adjuster waits on a title from the insured, a payoff letter from the lender, a crash report from the police and a valuation from a vendor. Each one depends on a diary someone has to remember.",
  facts: [
    {
      title: "Follow-up slips first.",
      body: "Desk adjusters carry well over 100 open files. Chasing documents is the first thing to slide, and nobody owns the days it adds.",
    },
    {
      title: "Every day has a price.",
      body: "Rental and storage accrue daily until the file closes. That cost follows elapsed time, not the complexity of the claim.",
    },
    {
      title: "The clock is statutory.",
      body: "Texas prompt-pay rules (Ins. Code ch. 542) expect every needed item requested within 15 days of notice, and a decision within 15 business days of receiving them.",
    },
  ],
  whyTotalLoss:
    "We start with total loss because the volume is high, the document set is well defined, four or more parties are involved, costs accrue daily, and the result is easy to measure: days from first notice to payment. The same engine extends to property, bodily injury and workers’ comp.",
} as const;

export const STEPS_HEADLINE = "Every stalled claim needs three things done.";
export const STEPS_LEDE =
  "Ask for the right documents. Make sure what arrives is right. Put a finished file in front of the adjuster.";

export type Feature = {
  label: string;
  title: string;
  body: string;
  points: readonly string[];
  art: "request" | "verify" | "handoff";
  /** What the picture shows, for people who cannot see it. */
  alt: string;
};

export const FEATURES: readonly Feature[] = [
  {
    label: "Request",
    title: "Every document, requested on day one.",
    body: "A versioned rule pack decides what the claim needs, by line, state and loss type. Same claim, same checklist, every time.",
    points: [
      "Each item cites the rule that requires it",
      "One request per party, in the channel they answer",
      "The adjuster approves first contact",
    ],
    art: "request",
    alt: "A checklist titled Required on day 0. Each row is a document and the rule that requires it, marked as requested.",
  },
  {
    label: "Verify",
    title: "Arrival is not approval.",
    body: "Each document is read and checked against the claim file before it counts. A failure triggers a specific re-request the same day.",
    points: [
      "VIN, owner, lender, account and dates matched",
      "Missing pages caught on arrival, not at settlement",
      "Follow-ups on a set cadence, within consent and quiet hours",
    ],
    art: "verify",
    alt: "A list of document checks. The title is marked as missing its back side and re-requested; the payoff letter and valuation are verified.",
  },
  {
    label: "Hand off",
    title: "One file, ready to decide.",
    body: "The adjuster sees what was collected, what was checked and what needs judgment, with the settlement drafted from source documents.",
    points: [
      "Settlement math traced to each document",
      "Negative equity and other edge cases escalated",
      "Every payment approved by a licensed adjuster",
    ],
    art: "handoff",
    alt: "A proposed settlement of $24,350 net, with a row each for the valuation, the deductible and the lender payoff, and the document each figure came from.",
  },
];

/** What keeps the agent safe to put in front of a policyholder. */
export const TRUST = {
  label: "Guardrails",
  headline: "Built to be trusted in front of a policyholder.",
  body: "The agent requests, checks and drafts. It never denies a claim, pays one or interprets coverage.",
  points: [
    {
      title: "The checklist is rules, not a model’s guess.",
      body: "Requirements come from a rule pack that compliance signs off, and every item cites its source.",
    },
    {
      title: "The agent never moves money.",
      body: "It proposes settlement math from source documents. A licensed adjuster approves every payment.",
    },
    {
      title: "It stops when the file needs judgment.",
      body: "Edge cases such as negative equity are escalated with the facts, not resolved.",
    },
    {
      title: "Everything is traced.",
      body: "Every model call, tool call and decision is recorded per claim, and regression tests run on every agent version.",
    },
  ],
  alt: "A list titled What the agent may do. Requesting documents and drafting the settlement are allowed. Issuing payment and interpreting coverage are marked adjuster only.",
} as const;

export const BUYERS = {
  label: "Who buys it",
  headline: "Built for mid-size auto carriers on ClaimCenter.",
  lede: "They feel the adjuster shortage most and cannot build this themselves. Most already run Guidewire, so the integration is known and repeatable.",
  cards: [
    {
      label: "Where we start",
      title: "US regional and mid-size P&C carriers.",
      points: [
        "$250M to $3B in direct written premium",
        "5,000 to 50,000 auto total losses a year",
        "ClaimCenter on Cloud, or on-prem 10.x with Cloud API",
        "Writing in prompt-pay states such as TX, FL, CA and GA",
      ],
    },
    {
      label: "Buying signals",
      title: "The pain is already on someone’s dashboard.",
      points: [
        "Total-loss cycle time above 20 days, or rising rental spend",
        "Caseloads above 120, attrition or a hiring freeze",
        "A Guidewire Cloud migration, with budget and a team in place",
        "Market conduct findings on late acknowledgments or requests",
      ],
    },
    {
      label: "Next, and not yet",
      title: "TPAs and MGAs follow. Some lines wait.",
      points: [
        "Next: TPAs and MGAs with delegated authority, paid per file",
        "Then: property, bodily injury and workers’ comp",
        "Not yet: carriers with no API to their claims system",
        "Not yet: commercial liability, where documents are negotiated",
      ],
    },
  ],
  roles: [
    {
      role: "Economic buyer",
      who: "Chief Claims Officer or SVP Claims",
      measures: "Cycle time, LAE ratio, leakage, satisfaction, adjuster capacity",
      hears: "Close total losses in days, not weeks, without adding headcount.",
    },
    {
      role: "Champion",
      who: "Director of Claims Ops or total-loss unit manager",
      measures: "Pending-document aging, diaries per adjuster, rental days, rework",
      hears: "Your team stops chasing paper. Files arrive at the desk complete.",
    },
    {
      role: "Technical owner",
      who: "Guidewire platform lead or claims IT",
      measures: "No core customization, upgrade safety, security review",
      hears: "A service account on Cloud API and App Events. No PCF changes.",
    },
    {
      role: "Gatekeepers",
      who: "Compliance, InfoSec, vendor risk and procurement",
      measures: "Prompt-pay rules, TCPA consent, PII, SOC 2, model risk",
      hears: "Checklists with citations, a human approving money, every action traced.",
    },
    {
      role: "Users",
      who: "Desk adjusters and total-loss specialists",
      measures: "Caseload, phone tag, blame for late files",
      hears: "One activity per claim when it is ready, not a dozen diaries.",
    },
  ],
} as const;

export const VALUE = {
  label: "Why it wins",
  headline: "Diaries remind people to chase. The agent does the chasing.",
  lede: "And it checks what comes back. Nothing a carrier uses today does both.",
  outcomes: [
    {
      title: "Shorter cycle time.",
      body: "Requests go out on day 0, not when an adjuster reaches the file. Bad documents are caught on arrival.",
    },
    {
      title: "Lower loss adjustment expense.",
      body: "Fewer rental and storage days, fewer hours of phone tag, and subrogation flagged from the police report.",
    },
    {
      title: "Defensible compliance.",
      body: "Every request is timestamped against the prompt-pay clock, and every agent action can be reviewed.",
    },
  ],
  alternatives: [
    {
      name: "ClaimCenter diaries and activities",
      gap: "They remind an adjuster to follow up. They do not write, send, verify or re-request.",
    },
    {
      name: "Offshore or BPO follow-up teams",
      gap: "Cost scales with headcount, handoffs add lag, and documents still go unchecked.",
    },
    {
      name: "RPA bots",
      gap: "They move data between screens. They cannot read a title photo or answer a lender.",
    },
    {
      name: "Salvage-vendor title services",
      gap: "One document, and only after assignment. We coordinate every party from first notice, and can hand title to these vendors.",
    },
    {
      name: "AI intake bots",
      gap: "They capture the first report well, then stop. The weeks of waiting come after intake.",
    },
  ],
} as const;

export const ROI = {
  label: "Return",
  headline: "What a day of cycle time is worth.",
  lede: "A starting model for discovery calls. Set the inputs to match a carrier’s book.",
} as const;

export const PRODUCTION = {
  label: "Path to production",
  headline: "From read-only to running in three stages.",
  lede: "Each stage has to earn the next, measured against a control group.",
  stages: [
    {
      label: "Weeks 0 to 6",
      title: "Shadow.",
      body: "Read-only on one total-loss unit. The agent builds checklists and drafts requests that nobody sends. We score them against what adjusters actually requested, and set the baseline.",
    },
    {
      label: "Weeks 6 to 14",
      title: "Assisted.",
      body: "Adjusters approve first contact. The agent runs follow-ups and validation. Success is a measured drop in cycle time with no rise in complaints.",
    },
    {
      label: "After week 14",
      title: "Autonomous follow-up.",
      body: "Within approved policy, follow-ups and re-requests run without sign-off. Then more states, more lines and TPAs.",
    },
  ],
  whyNow: [
    "Document AI can now verify fields such as VIN, amounts, dates and signatures, not just classify the page.",
    "The adjuster workforce is shrinking while claim volume and severity rise.",
    "Guidewire Cloud API and App Events make an outside agent a supported integration.",
    "Regulators and customers both judge carriers on time to settle.",
  ],
  needs: [
    { name: "Integration", detail: "ClaimCenter Cloud API, App Events, the carrier’s DMS, SMS and email with consent capture, SSO" },
    { name: "Security", detail: "SOC 2 Type II, PII minimization, data residency, carrier-managed keys" },
    { name: "Governance", detail: "Rule packs signed off by compliance, model risk documentation, regression evals per version" },
    { name: "Operations", detail: "Adjuster override everywhere, a kill switch per claim and per channel, audit export" },
  ],
} as const;

/** The hypotheses the page rests on, and what would prove each wrong. */
export const OPEN_QUESTIONS = {
  label: "Open questions",
  headline: "What we still need to prove.",
  lede: "The assumptions this page rests on, and how we plan to test each one.",
  items: [
    {
      title: "Wedge or platform",
      body: "Confirm total loss is a top-three cycle-time pain at five or more target carriers before extending to property, workers’ comp or bodily injury.",
    },
    {
      title: "Who owns the budget",
      body: "Claims Ops, a transformation program or IT? Mid-size carriers often buy through their Guidewire integrator. Map the purchase path in discovery.",
    },
    {
      title: "Overlap with incumbents",
      body: "Salvage vendors sell title procurement, and CCC and Mitchell own valuation. We coordinate across them and partner on title.",
    },
    {
      title: "Baseline data",
      body: "The return depends on a carrier’s own numbers: days with an open request, rental days per total loss, re-requests per file.",
    },
    {
      title: "Integration depth",
      body: "Cloud API covers notes, documents and activities. Confirm on-prem ClaimCenter 9 and 10, DMS and messaging stack per prospect.",
    },
    {
      title: "Pricing",
      body: "Hypothesis: a per-claim fee at about 10% of measured savings, with a platform minimum. Test it against per-seat expectations.",
    },
    {
      title: "Liability",
      body: "The agent requests, validates and drafts. It never denies, pays or interprets coverage. That boundary goes in the MSA and the rule pack.",
    },
  ],
} as const;

export const CLOSE = {
  headline: "Start with one total-loss unit.",
  lede: "Six weeks, read-only. We score the agent’s checklists against what your adjusters actually requested.",
} as const;
