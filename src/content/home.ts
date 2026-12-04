/**
 * What the Chaser home page says, in one place.
 *
 * The page is for the hackathon judges, most of whom do not work in
 * insurance, and for owners and operations leads at the insurance agencies
 * that would buy it. After the hero it has three sections: the live agent,
 * how each event technology is used (src/content/stack.ts), and the
 * go-to-market case set against the four judging criteria.
 *
 * All figures come from the synthetic scenario in
 * src/lib/submission/scenario.ts and the appetite guide in
 * src/lib/submission/requirements.ts. Change them there first. The page
 * quotes no industry statistics.
 */

import { FACTS } from "@/lib/submission/scenario";

export const HEADLINE = "The AI submission assistant for insurance agencies.";

/** Kept under 60 characters so search results show all of it. */
export const SEO_TITLE = "Chaser | Quote intake by text and voice";

export const HOME = {
  headline: HEADLINE,
  lede: "When a business owner texts or calls your agency for a quote, Chaser tells them which documents are needed, follows up until they arrive and checks each one. Your broker gets a complete submission, the package insurers need before they can quote, ready to send to market.",
} as const;

/** The live agent, on the page. */
export const DEMO = {
  label: "Live demo",
  headline: "You own a restaurant group. Text your insurance agency.",
  body: `This is the real agent, not a recording. You are ${FACTS.insured.contact}, who owns a restaurant group in Austin and needs a quote, so you text ${FACTS.broker.agency}. Text it or attach a document, or flip the phone to Talk and speak with it. The debug panel beside it shows every model call, tool call and check as it happens.`,
  note: "All data is synthetic. The checklist, document checks and appetite check are computed by code, not by the model. Attach the loss runs with a fire the owner did not mention to watch the agent hand the file to the broker instead of passing it as clean.",
} as const;

/** The recorded test call under the demo card. The conversation itself is in sample-call.json. */
export const LISTEN = {
  label: "Hear it",
  headline: "A busy owner calls. Listen to what the agent says.",
  body: `Three voice messages from Dana, and the agent’s answer to each. It checks what she told it, explains a loss run in plain words, and when she asks what it will cost, it says only ${FACTS.broker.producer.split(" ")[0]} can answer that and asks for a call.`,
} as const;

export type Criterion = {
  /** The judging criterion this answers, in the brief's own words. */
  label: string;
  title: string;
  body: string;
  points: readonly string[];
  link?: { href: string; label: string };
};

/** The go-to-market case, set against the four things the judges score. */
export const GTM = {
  label: "Go to market",
  headline: "Sell to the agency. Start with one.",
  lede: "The case in the four parts it is judged on: the problem, the working agent, proof it is reliable and the path to buyers.",
  criteria: [
    {
      label: "Insurance problem",
      title: "Quotes stall on missing paperwork.",
      body: "A business owner asks for a quote. The agency asks for a statement of values, loss runs and inspection reports, and then asks again. The request sits until every document arrives and is right.",
      points: [
        "The chasing falls on licensed account managers and producers",
        "Owners are asked in jargon and do not know where to get the documents",
        "Incomplete submissions come back from the market and the account waits again",
      ],
    },
    {
      label: "Working agent",
      title: "It runs on this page.",
      body: "The demo above is the deployed agent on one synthetic quote request, from the first text to a complete submission.",
      points: [
        "Texts, voice messages and documents go through one public endpoint, POST /api/chat",
        "The checklist, document checks and appetite check are computed by code from the market’s written guide",
        "It never quotes, binds, declines or gives coverage advice; those go to the licensed broker",
      ],
      link: { href: "#demo", label: "Try the live agent" },
    },
    {
      label: "Proven reliability",
      title: "Every answer can be traced and retested.",
      body: "A business owner should never be told a number nobody can source, so the agent is built to be checked.",
      points: [
        "Every model call, tool call and document check is traced to PRISM, one session per conversation",
        "A reply stating a dollar figure with no source is withheld",
        "Instructions written inside a document are treated as data, and the file goes to the broker",
      ],
      link: { href: "/evals", label: "See the test results" },
    },
    {
      label: "Path to buyers",
      title: "The agency principal buys it.",
      body: "Independent agencies place small commercial business for local owners, and their licensed staff are the scarce resource. The markets they submit to benefit too, because submissions arrive complete.",
      points: [
        "Why now: owners already text, and markets automating their own intake send incomplete submissions back faster",
        "First class of business: restaurant package, where the required documents and appetite rules are written down",
        "Production needs the agency’s phone number and management system, SOC 2, consent to text and sign-off from its errors and omissions carrier",
        "Pricing hypothesis, untested: a monthly fee per agency plus a charge per completed submission",
      ],
    },
  ],
  rollout: {
    title: "Three stages, each earned at one agency.",
    stages: [
      {
        title: "1. Shadow.",
        body: "Read-only on one agency’s new quote requests. The agent drafts checklists and messages that nobody sends, and we score them against what the account managers actually asked for.",
      },
      {
        title: "2. Assisted.",
        body: "A broker approves each first message to a client. The agent runs follow-ups and document checks. Success is a measured drop in time from request to a complete submission.",
      },
      {
        title: "3. First contact.",
        body: "The agent answers new quote requests on the agency’s number within the approved guides. Anything that needs a license still goes to a broker.",
      },
    ],
  },
} as const satisfies {
  label: string;
  headline: string;
  lede: string;
  criteria: readonly Criterion[];
  rollout: { title: string; stages: readonly { title: string; body: string }[] };
};
