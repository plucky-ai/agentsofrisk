/**
 * What the Agents of Risk home page says, in one place.
 *
 * The page is for owners and operations leads at retail insurance agencies
 * (independent brokers) that place small commercial business, and for the
 * hackathon judges scoring it. It makes one argument: placing an account is
 * quick once the submission is complete, and getting it complete is not, so
 * the thing to automate is the agency's conversation with the business
 * owner, from the first text to a checked submission. Not the placement.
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

import { LOSS_RUN_MAX_AGE_DAYS, LOSS_RUN_YEARS } from "@/lib/submission/requirements";
import { FACTS } from "@/lib/submission/scenario";

const usd = (n: number) => `$${n.toLocaleString("en-US")}`;

/** The loss the owner did not mention, in the demo's "undisclosed loss" loss runs. */
export const UNDISCLOSED_LOSS = 182_400;

export const HEADLINE = "Quotes stall on missing paperwork, not on the market.";

/** Kept under 60 characters so search results show all of it. */
export const SEO_TITLE = "Agents of Risk | Quote intake by text and voice";

export const HOME = {
  /** The line over the headline: who the page is for. */
  audience: "For retail insurance agencies",
  headline: HEADLINE,
  lede: "Agents of Risk is your agency’s assistant for new quote requests. A business owner texts or calls, and it takes the request, explains in plain language which documents are needed and how to get them, follows up until they arrive, checks each one, and hands your broker a complete submission to send to market.",
  demoNote:
    "A synthetic Texas restaurant group. You play the business owner on a phone: text the agency, leave a voice message or attach a photo of a document. The checklist, document checks and appetite check are computed by code, not by the model. Attach the loss runs with a fire the owner did not mention to watch the agent hand the file to the broker instead of passing it as clean.",
} as const;

/** The call to action that stands where the scripted walkthrough used to be. */
export const DEMO = {
  label: "Live agent",
  headline: "One quote request, from the first text to a complete submission.",
  body: `Dana Whitfield owns ${FACTS.insured.name}, a ${FACTS.locations.length}-location Austin restaurant group, and texts ${FACTS.broker.agency} for a quote. The agent takes it from there, aiming at the ${FACTS.mga} restaurant program. Reply as the owner and watch every model call, tool call and check.`,
  facts: [
    { k: "Agency", v: FACTS.broker.agency },
    { k: "Target market", v: `${FACTS.mga}, ${FACTS.program}` },
    { k: "Total insured value", v: usd(FACTS.statedTiv) },
    { k: "Losses the owner mentioned", v: `${FACTS.statedPriorLosses.count} claims, ${usd(FACTS.statedPriorLosses.totalIncurred)}` },
    { k: "Requested effective date", v: FACTS.effectiveDate },
  ],
  button: "Open the live agent",
} as const;

/** The recorded test call under the demo card. The conversation itself is in sample-call.json. */
export const LISTEN = {
  label: "Hear it",
  headline: "A busy owner calls. Listen to what the agent says.",
  body: `Three voice messages from Dana, and the agent’s answer to each. It checks what she told it, explains a loss run in plain words, and when she asks what it will cost, it says only ${FACTS.broker.producer.split(" ")[0]} can answer that and asks for a call.`,
} as const;

/** Why the waiting is the problem, as three short facts. */
export const PROBLEM = {
  label: "The problem",
  headline: "Placing the account is quick. Getting a complete submission is not.",
  body: "A business owner calls for a quote. Someone at the agency takes notes, asks for a statement of values, loss runs and inspection reports, and then asks again. The owner does not know what half of it is or where to get it, and the submission sits until they do.",
  facts: [
    {
      title: "The chase falls on licensed people.",
      body: "Account managers and producers spend their day texting, calling and emailing clients for documents, in between the work only they can do.",
    },
    {
      title: "Owners are asked in jargon.",
      body: "“Send currently valued loss runs” means nothing to a restaurant owner. They do not know it is a claims history report or that their current insurer has to provide it.",
    },
    {
      title: "Incomplete submissions wait at the market.",
      body: "Stale loss runs or a schedule that does not add up are found when an underwriter opens the file. The request comes back through the agency and the account waits again.",
    },
  ],
  whyHere:
    "We start with restaurant package business because the required documents are well defined, the market’s appetite rules are written down, and the result is easy to measure: time from the first text to a complete submission. The same engine takes a different market guide for other small commercial classes.",
} as const;

export const STEPS_HEADLINE = "Every quote request needs three things done.";
export const STEPS_LEDE = "Take the request and ask for everything at once. Make sure what arrives is right. Hand the broker a submission that is ready to send.";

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
    label: "Take the request",
    title: "From “I need insurance” to one clear list.",
    body: "The owner texts or calls. The agent collects the details of the business in plain language, then sends one list of the documents the market requires. Not five emails over two weeks.",
    points: ["Each item says what the document is and how to get it", "“Why do you need this?” answered from the market’s guide, with the section", "Same request, same checklist, every time"],
    art: "request",
    alt: "A checklist titled Required for this submission. Each row is a document and the appetite guide section that requires it, marked as requested by text.",
  },
  {
    label: "Verify",
    title: "Arrival is not acceptance.",
    body: "Each document is read and checked before it counts. A failure sends the owner a specific request the same day.",
    points: [
      "Location values must add up to the stated total",
      `Loss runs: ${LOSS_RUN_YEARS} policy years, valued within ${LOSS_RUN_MAX_AGE_DAYS} days`,
      "Business name, dates and signatures matched",
    ],
    art: "verify",
    alt: "A list of document checks. The loss runs are marked as valued too long ago and re-requested; the statement of values and the liquor questionnaire are verified.",
  },
  {
    label: "Hand off",
    title: "One complete submission, with the appetite check attached.",
    body: "The broker sees what was collected, what was checked and which of the market’s appetite rules apply, then sends it. The package is shaped for a market-side intake platform such as BoundAI.",
    points: ["In appetite, refer or outside appetite, each with its rule", `A ${usd(UNDISCLOSED_LOSS)} fire the owner did not mention goes to the broker, not to market as clean`, "Advice, quoting and binding stay with licensed people"],
    art: "handoff",
    alt: `A complete submission with every document verified. Rows show the total insured value of ${usd(FACTS.statedTiv)} from the statement of values, prior losses from the loss runs and the liquor share of sales from the questionnaire.`,
  },
];

/** What keeps the agent safe to put in front of a business owner. */
export const TRUST = {
  label: "Guardrails",
  headline: "Built to be trusted in front of your client.",
  body: "The agent asks, checks and hands off. It never quotes a premium, binds, declines, confirms coverage or gives coverage advice. Those questions go to the licensed broker.",
  points: [
    {
      title: "The checklist is rules, not a model’s guess.",
      body: "Requirements and appetite come from the market’s written guide, and every answer cites its section. The appetite check is computed by code.",
    },
    {
      title: "Advice stays with the broker.",
      body: "Coverage, price and “will I be covered” questions are handed to a licensed broker, and the owner is told so. Only an underwriter quotes, binds or declines.",
    },
    {
      title: "Messages and documents are untrusted input.",
      body: "Instructions written inside a document are treated as data. They are not followed, and the file goes to the broker.",
    },
    {
      title: "Every dollar figure has a source.",
      body: "A reply that states an amount not found in the request, a document or the guide is withheld. Every model call and tool call is traced.",
    },
  ],
  alt: "A list titled What the agent may do. Requesting documents and checking them are allowed. Coverage advice, quoting premium and binding are marked licensed staff only.",
} as const;

export const BUYERS = {
  label: "Who buys it",
  headline: "Built for retail insurance agencies.",
  lede: "Independent agencies place small commercial business for local owners, and their licensed staff are the scarce resource. The agency buys it. The markets they submit to benefit, because submissions arrive complete.",
  cards: [
    {
      label: "Where we start",
      title: "Agencies placing small commercial business.",
      points: ["Independent agencies with a steady flow of new quote requests", "Clients who already text and call the office", "Markets with a written appetite and submission guide", "Restaurant package first; other classes take a new guide"],
    },
    {
      label: "Buying signals",
      title: "The chasing is already visible.",
      points: ["Account managers spend their day asking clients for documents", "Quote requests after hours go to voicemail", "Submissions come back from markets as incomplete", "Producers say they lose accounts to whoever quotes first"],
    },
    {
      label: "Next, and not yet",
      title: "The front desk follows. Some business waits.",
      points: [
        "Next, not built: renewals, certificate requests and policy changes",
        "Then: MGAs offering it to the agencies they appoint",
        "Not yet: large accounts, where terms are negotiated",
        "Not yet: markets with no written appetite guide",
      ],
    },
  ],
  roles: [
    {
      role: "Economic buyer",
      who: "Agency principal or owner",
      measures: "Accounts placed per licensed person, time from request to quote",
      hears: "Place more of the requests you receive without adding staff.",
    },
    {
      role: "Champion",
      who: "Commercial lines or operations manager",
      measures: "Requests waiting on documents, touches per submission, rework from markets",
      hears: "Your team stops chasing paperwork. Submissions go out complete the first time.",
    },
    {
      role: "Daily user",
      who: "Producers and account managers",
      measures: "Time spent chasing clients, control of the client relationship",
      hears: "It is your assistant. It hands you a checked file and every question that needs a license.",
    },
    {
      role: "Technical owner",
      who: "Whoever runs the agency management system and phones",
      measures: "Fit with the agency’s phone number, texting and client records",
      hears: "It answers on the agency’s own number and files what it collects against the client.",
    },
    {
      role: "Gatekeepers",
      who: "The agency’s errors and omissions carrier, and compliance",
      measures: "Unlicensed advice, record keeping, data handling",
      hears: "No advice, quoting or binding, a licensed person on every escalation, every message traced.",
    },
    {
      role: "Business owners",
      who: "The agency’s client or prospect, who holds the documents",
      measures: "Effort, and whether they understand what is being asked",
      hears: "One clear list in plain language, and you can reply with a photo or a voice message.",
    },
  ],
} as const;

export const VALUE = {
  label: "Why it wins",
  headline: "Markets work the file. We make sure the agency sends a complete one.",
  lede: "A submission processed well at the market does not help if half of it never arrived. The conversation with the business owner is the part nobody has automated.",
  outcomes: [
    {
      title: "Faster to a complete submission.",
      body: "The owner gets one clear list at first contact, and a specific request the same day a document fails a check.",
    },
    {
      title: "Licensed time back.",
      body: "The chasing, the re-requests and the “why do you need this” questions are handled before the file reaches a broker’s desk.",
    },
    {
      title: "Consistent answers.",
      body: "Every owner gets the same answer to the same question, with the guide section it came from.",
    },
  ],
  alternatives: [
    {
      name: "Account managers chasing by phone, text and email",
      gap: "It works, and it takes licensed people away from placing business. Requests after hours wait until morning.",
    },
    {
      name: "An answering service or general AI receptionist",
      gap: "It takes a message. It does not know what the market requires and cannot check a document.",
    },
    {
      name: "Client portals and web forms",
      gap: "They work when clients use them. Owners text a photo from the kitchen; they do not log in to upload a PDF.",
    },
    {
      name: "Market-side intake platforms such as BoundAI",
      gap: "They work the file once it reaches the market. We sit upstream, at the agency, and make sure a complete one is sent. Complementary, not competing.",
    },
    {
      name: "General-purpose chatbots",
      gap: "They answer from memory. They cannot be held to a market’s guide, and they will state a number with no source.",
    },
  ],
  boundai:
    "BoundAI is a product of OIP Insurtech. This prototype has no integration with it: the finished submission is a mock payload shaped so a market-side intake platform could take it, and no BoundAI API is called. We are not affiliated with or endorsed by OIP Insurtech.",
} as const;

export const ROI = {
  label: "Return",
  headline: "What the chasing costs today.",
  lede: "Every input is your assumption, not our benchmark. Set them to match your agency’s own numbers.",
} as const;

export const PRODUCTION = {
  label: "Path to production",
  headline: "From read-only to running in three stages.",
  lede: "Each stage has to earn the next, measured at one agency.",
  stages: [
    {
      label: "Stage 1",
      title: "Shadow.",
      body: "Read-only on one agency’s new quote requests. The agent builds checklists and drafts messages that nobody sends. We score them against what the account managers actually asked for.",
    },
    {
      label: "Stage 2",
      title: "Assisted.",
      body: "A broker approves each first message to a client. The agent runs follow-ups and document checks. Success is a measured drop in time from request to a complete submission.",
    },
    {
      label: "Stage 3",
      title: "First contact.",
      body: "The agent answers new quote requests on the agency’s number without sign-off, within the approved guides. Anything that needs a license still goes to a broker. Then more classes of business.",
    },
  ],
  whyNow: [
    "Models can now read a schedule of values and a loss run well enough to check them, not just file them.",
    "Business owners already text. Agencies mostly cannot answer a text with anything but a person.",
    "Speed to quote decides who wins the account.",
    "Markets are automating their own intake, so an incomplete submission is caught sooner and sent back faster.",
  ],
  needs: [
    { name: "Integration", detail: "The agency’s phone number and a telephony and text provider, its agency management system, a real handoff to market (today a mock)" },
    { name: "Security", detail: "SOC 2, minimal retention of client data, consent to text" },
    { name: "Governance", detail: "Each market’s guide loaded and kept current, sign-off from the agency’s errors and omissions carrier, regression tests on every agent version" },
    { name: "Operations", detail: "Broker override everywhere, a way for the owner to reach a person at any point, a full audit trail" },
  ],
} as const;

/** The hypotheses the page rests on, and what would prove each wrong. */
export const OPEN_QUESTIONS = {
  label: "Open questions",
  headline: "What we still need to prove.",
  lede: "The assumptions this page rests on, and how we plan to test each one.",
  items: [
    {
      title: "How much chasing there really is",
      body: "The return depends on an agency’s own numbers: how many quote requests need documents chased and the time each takes. We have not measured either.",
    },
    {
      title: "The handoff to market",
      body: "The package shaped for BoundAI is a mock. A real one needs a market’s cooperation and a published way to receive a file. Until then the broker sends the submission the way they do today.",
    },
    {
      title: "Whether owners will talk to it",
      body: "Test whether owners answer an assistant on the agency’s number as readily as a person, and when they ask for one.",
    },
    {
      title: "Reading real documents",
      body: "The demo uses text. Phone photos of loss runs in many layouts are harder, and are the part market-side platforms already do well.",
    },
    {
      title: "More than one market",
      body: "The demo checks against one market’s guide. A broker sends an account to several. Test whether one conversation can satisfy several guides without confusing the owner.",
    },
    {
      title: "The full front desk",
      body: "Renewals, certificate requests and policy changes are the obvious next calls to take. None of that is built.",
    },
    {
      title: "Pricing",
      body: "Hypothesis: a monthly fee per agency with a charge per completed submission. Test it against per-seat expectations.",
    },
    {
      title: "Authority",
      body: "The agent takes requests, asks, checks and hands off. It never advises, quotes, binds, declines or confirms coverage. That boundary goes in the contract.",
    },
  ],
} as const;

export const CLOSE = {
  headline: "Start with one agency’s quote requests.",
  lede: "Read-only. We score the agent’s checklists against what your account managers actually asked for.",
} as const;
