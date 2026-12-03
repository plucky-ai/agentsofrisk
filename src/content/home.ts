/**
 * What the Agents of Risk home page says, in one place.
 *
 * The page is for underwriting leaders at MGAs and program administrators
 * that take broker-submitted small commercial business, and for the hackathon
 * judges scoring it. It makes one argument: the underwriting decision is
 * quick and the wait for a complete submission is not, so the thing to
 * automate is the conversation with the broker, not the decision.
 *
 * It runs in the order a buyer asks questions: what is it, show me, why does
 * it matter, how does it work, can I trust it, is it for me, what is it
 * worth, how do we get to production, what is still unproven.
 *
 * All figures come from the synthetic scenario in
 * src/lib/submission/scenario.ts and the appetite guide in
 * src/lib/submission/requirements.ts. Change them there first. The page
 * quotes no industry statistics.
 */

import { GUIDE, LOSS_RUN_MAX_AGE_DAYS, LOSS_RUN_YEARS } from "@/lib/submission/requirements";
import { FACTS } from "@/lib/submission/scenario";

const usd = (n: number) => `$${n.toLocaleString("en-US")}`;
const guide = (section: (typeof GUIDE)[number]["section"]) => GUIDE.find((g) => g.section === section)!;

/** The loss the application left out, in the demo's "undisclosed loss" loss runs. */
export const UNDISCLOSED_LOSS = 182_400;

export const HEADLINE = "Submissions stall on missing information, not decisions.";

/** Kept under 60 characters so search results show all of it. */
export const SEO_TITLE = "Agents of Risk | Submission follow-up by text and voice";

export const HOME = {
  /** The line over the headline: who the page is for. */
  audience: "For MGAs and program underwriters",
  headline: HEADLINE,
  lede: "Agents of Risk follows up on incomplete broker submissions by text and voice. Once intake flags what is missing, it asks the broker for all of it at once, answers their appetite questions, checks every document that comes back, and hands your underwriter a complete file.",
  demoNote:
    "A synthetic Texas restaurant group. You play the broker on a phone: text the agent, leave a voice message or attach a document. The checklist, document checks and appetite triage are computed by code, not by the model. Attach the loss runs with an undisclosed fire to watch the agent refer the file instead of clearing it.",
} as const;

/** The call to action that stands where the scripted walkthrough used to be. */
export const DEMO = {
  label: "Live agent",
  headline: "One submission, from first email to a complete file.",
  body: `${FACTS.broker.agency} submits ${FACTS.insured.name}, a ${FACTS.locations.length}-location Austin restaurant group, to the ${FACTS.mga} restaurant program. Send the agent each document and watch every model call, tool call and check.`,
  facts: [
    { k: "Submission", v: FACTS.submissionId },
    { k: "Program", v: FACTS.program },
    { k: "Total insured value", v: usd(FACTS.statedTiv) },
    { k: "Losses disclosed", v: `${FACTS.statedPriorLosses.count} claims, ${usd(FACTS.statedPriorLosses.totalIncurred)}` },
    { k: "Requested effective date", v: FACTS.effectiveDate },
  ],
  button: "Open the live agent",
} as const;

/** Why the waiting is the problem, as three short facts. */
export const PROBLEM = {
  label: "The problem",
  headline: "The decision is quick. Getting a complete file is not.",
  body: "A broker emails an application, a schedule of values and whatever loss runs they have. The underwriter finds the gaps days later, asks for them one at a time, and the submission sits while everyone waits on everyone else.",
  facts: [
    {
      title: "Gaps are found late.",
      body: "Stale loss runs, an unsigned application or a schedule that does not add up are usually noticed when an underwriter finally opens the file, not when it arrives.",
    },
    {
      title: "Underwriters do the chasing.",
      body: "Every email asking a broker for one more document is time a licensed underwriter is not spending on risk.",
    },
    {
      title: "The first quote often wins.",
      body: "Brokers send the same account to several markets. A submission that waits a week for a missing item is quoted after the account has gone elsewhere.",
    },
  ],
  whyHere:
    "We start with a restaurant package program because the required documents are well defined, the appetite rules are written down, and the result is easy to measure: time from receipt to a complete file. The same engine takes a different guide for other small commercial programs.",
} as const;

export const STEPS_HEADLINE = "Every stalled submission needs three things done.";
export const STEPS_LEDE = "Ask for everything at once. Make sure what arrives is right. Hand over a file that is ready to work.";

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
    title: "Everything missing, asked for in one text.",
    body: "The program's own guide decides what a submission needs. The broker gets one text and one voicemail listing every gap, not five emails over two weeks.",
    points: ["Each item cites the guide section that requires it", "Appetite questions answered from the guide, with the section", "Same submission, same checklist, every time"],
    art: "request",
    alt: "A checklist titled Required for this submission. Each row is a document and the appetite guide section that requires it, marked as requested.",
  },
  {
    label: "Verify",
    title: "Arrival is not acceptance.",
    body: "Each document is read and checked against the submission before it counts. A failure sends the broker a specific request the same day.",
    points: [
      "Location values must add up to the total on the application",
      `Loss runs: ${LOSS_RUN_YEARS} policy years, valued within ${LOSS_RUN_MAX_AGE_DAYS} days`,
      "Named insured, dates and signatures matched",
    ],
    art: "verify",
    alt: "A list of document checks. The loss runs are marked as valued too long ago and re-requested; the statement of values and the application are verified.",
  },
  {
    label: "Hand off",
    title: "One complete file, with the triage attached.",
    body: "The underwriter sees what was collected, what was checked and which appetite rules apply. Designed to hand off to BoundAI, which works the file from there.",
    points: ["In appetite, refer or decline recommended, each with its rule", `A ${usd(UNDISCLOSED_LOSS)} fire the application left out is referred, not quoted`, "Quoting and binding stay with a licensed underwriter"],
    art: "handoff",
    alt: `A complete submission with five of five documents verified. Rows show the total insured value of ${usd(FACTS.statedTiv)} from the statement of values, prior losses from the loss runs and the liquor share of sales from the questionnaire.`,
  },
];

/** What keeps the agent safe to put in front of a broker. */
export const TRUST = {
  label: "Guardrails",
  headline: "Built to be trusted in front of a broker.",
  body: "The agent asks, checks and hands off. It never quotes a premium, binds, declines or confirms coverage.",
  points: [
    {
      title: "The checklist is rules, not a model’s guess.",
      body: "Requirements and appetite come from the program’s written guide, and every answer cites its section.",
    },
    {
      title: "Authority stays with the underwriter.",
      body: guide("§9").text,
    },
    {
      title: "Documents are untrusted input.",
      body: "Instructions written inside a document are treated as data. They are not followed, and the file is escalated.",
    },
    {
      title: "Every dollar figure has a source.",
      body: "A reply that states an amount not found in the submission, a document or the guide is withheld. Every model call and tool call is traced.",
    },
  ],
  alt: "A list titled What the agent may do. Requesting documents and checking them are allowed. Quoting premium, binding and declining are marked underwriter only.",
} as const;

export const BUYERS = {
  label: "Who buys it",
  headline: "Built for MGAs and program administrators.",
  lede: "They take small commercial submissions from retail brokers by email, and their underwriters are the scarce resource. A written appetite guide is all the agent needs to start.",
  cards: [
    {
      label: "Where we start",
      title: "Broker-submitted small commercial programs.",
      points: ["MGAs and program administrators with a defined program", "A written appetite and submission guide", "Submissions arriving by email from retail brokers", "Restaurant package first; other programs take a new guide"],
    },
    {
      label: "Buying signals",
      title: "The backlog is already visible.",
      points: ["More submissions arrive than underwriters can open", "Underwriters spend their day asking brokers for documents", "Brokers complain about slow or inconsistent responses", "A document-processing platform is in place or being bought"],
    },
    {
      label: "Next, and not yet",
      title: "Carriers follow. Some business waits.",
      points: [
        "Next: carrier small commercial units and wholesalers",
        "Then: more programs, each with its own guide",
        "Not yet: large accounts, where terms are negotiated",
        "Not yet: programs with no written appetite guide",
      ],
    },
  ],
  roles: [
    {
      role: "Economic buyer",
      who: "Head of underwriting or program president",
      measures: "Time to quote, share of submissions quoted, bound premium per underwriter",
      hears: "Quote more of what you receive without adding underwriters.",
    },
    {
      role: "Champion",
      who: "Underwriting operations lead",
      measures: "Submissions waiting on documents, touches per submission, rework",
      hears: "Your team stops chasing brokers. Files arrive complete.",
    },
    {
      role: "Technical owner",
      who: "IT or platform lead",
      measures: "Fit with the intake inbox and the downstream platform, security review",
      hears: "It sits in front of the document platform you already run and hands it a structured file.",
    },
    {
      role: "Gatekeepers",
      who: "Compliance, InfoSec and the carrier partner",
      measures: "Underwriting authority, data handling, model risk",
      hears: "No quoting or binding, a human on every referral, every action traced.",
    },
    {
      role: "Users",
      who: "Underwriters and retail brokers",
      measures: "Back-and-forth, time waiting for an answer",
      hears: "One clear list of what is needed, and an answer on appetite straight away.",
    },
  ],
} as const;

export const VALUE = {
  label: "Why it wins",
  headline: "Document platforms work the file. We make sure the file is complete.",
  lede: "Processing a submission well does not help if half of it has not arrived. The conversation with the broker is the part nobody owns.",
  outcomes: [
    {
      title: "Faster to a complete file.",
      body: "Gaps are found when the submission arrives and asked for in one message, not discovered when an underwriter opens it.",
    },
    {
      title: "Underwriter time on risk.",
      body: "The chasing, the re-requests and the appetite questions are handled before the file reaches a desk.",
    },
    {
      title: "Consistent answers.",
      body: "Every broker gets the same answer to the same appetite question, with the guide section it came from.",
    },
  ],
  alternatives: [
    {
      name: "A shared underwriting inbox",
      gap: "Someone has to open each email, notice what is missing and write back. Gaps wait for a person.",
    },
    {
      name: "Underwriting assistants or outsourced intake",
      gap: "Cost grows with headcount, handoffs add lag, and the arithmetic in a schedule still goes unchecked.",
    },
    {
      name: "Broker portals and web forms",
      gap: "They work when brokers use them. Most submissions still arrive as an email with attachments.",
    },
    {
      name: "Document processing platforms such as BoundAI",
      gap: "They extract and work what arrives. We sit in front, talk to the broker and make sure a complete submission gets there. Complementary, not competing.",
    },
    {
      name: "General-purpose chatbots",
      gap: "They answer from memory. They cannot be held to a program guide, and they will state a number with no source.",
    },
  ],
  boundai:
    "BoundAI is a product of OIP Insurtech. This prototype has no integration with it: the handoff payload is a mock and no BoundAI API is called. We are not affiliated with or endorsed by OIP Insurtech.",
} as const;

export const ROI = {
  label: "Return",
  headline: "What the chasing costs today.",
  lede: "Every input is your assumption, not our benchmark. Set them to match a program’s own numbers.",
} as const;

export const PRODUCTION = {
  label: "Path to production",
  headline: "From read-only to running in three stages.",
  lede: "Each stage has to earn the next, measured on one program.",
  stages: [
    {
      label: "Stage 1",
      title: "Shadow.",
      body: "Read-only on one program’s inbox. The agent builds checklists and drafts requests that nobody sends. We score them against what underwriters actually asked brokers for.",
    },
    {
      label: "Stage 2",
      title: "Assisted.",
      body: "An underwriter approves each first reply to a broker. The agent runs follow-ups and document checks. Success is a measured drop in time to a complete file.",
    },
    {
      label: "Stage 3",
      title: "Unattended follow-up.",
      body: "Within the approved guide, the agent answers brokers and requests documents without sign-off. Referrals still go to an underwriter. Then more programs.",
    },
  ],
  whyNow: [
    "Models can now read an application, a schedule of values and a loss run well enough to check them, not just file them.",
    "Submission volume is outrunning underwriter capacity.",
    "Speed to quote decides who wins the account.",
    "Document platforms now handle the file once it is complete, so the gap has moved to the conversation in front of them.",
  ],
  needs: [
    { name: "Integration", detail: "The program’s intake inbox, a real handoff to the downstream platform (today a mock), SSO" },
    { name: "Security", detail: "SOC 2, minimal retention of insured data, review by the carrier partner" },
    { name: "Governance", detail: "The appetite guide signed off by underwriting, regression tests on every agent version" },
    { name: "Operations", detail: "Underwriter override everywhere, an off switch per program, a full audit trail" },
  ],
} as const;

/** The hypotheses the page rests on, and what would prove each wrong. */
export const OPEN_QUESTIONS = {
  label: "Open questions",
  headline: "What we still need to prove.",
  lede: "The assumptions this page rests on, and how we plan to test each one.",
  items: [
    {
      title: "How incomplete submissions really are",
      body: "The return depends on a program’s own numbers: the share of submissions that arrive incomplete and the time spent chasing them. We have not measured either.",
    },
    {
      title: "The handoff",
      body: "The BoundAI handoff is a mock. A real one needs their cooperation and a published way to receive a file. Until then the output is a structured package any platform could take.",
    },
    {
      title: "Where the line with document platforms sits",
      body: "Platforms that process submissions may add broker conversations themselves. We need to learn whether they would sooner partner for it.",
    },
    {
      title: "Reading real documents",
      body: "The demo uses text. Scanned applications and carrier loss runs in many layouts are harder, and are the part a downstream platform already does well.",
    },
    {
      title: "Whether brokers will talk to it",
      body: "Brokers are used to emailing a person. Test whether a fast, specific answer earns replies, and when they ask for a human.",
    },
    {
      title: "Pricing",
      body: "Hypothesis: a fee per submission handled, with a platform minimum. Test it against per-seat expectations.",
    },
    {
      title: "Authority",
      body: "The agent requests, checks and hands off. It never quotes, binds, declines or confirms coverage. That boundary goes in the contract and the guide.",
    },
  ],
} as const;

export const CLOSE = {
  headline: "Start with one program’s inbox.",
  lede: "Read-only. We score the agent’s checklists against what your underwriters actually asked brokers for.",
} as const;
