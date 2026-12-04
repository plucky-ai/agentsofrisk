/**
 * What the Chaser home page says, in one place.
 *
 * The page is for the hackathon judges, most of whom do not work in
 * insurance, and for owners and operations leads at the insurance agencies
 * that would buy it. After the hero it has three sections: the live agent,
 * one short answer to each of the four judging criteria, and what we used
 * from the event technologies (src/content/stack.ts).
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
  lede: "A business owner texts or calls for a quote. Chaser collects the documents, checks each one and hands your broker a submission ready to send to market.",
} as const;

/** The live agent, on the page. */
export const DEMO = {
  label: "Live demo",
  headline: "You own a restaurant group. Text your insurance agency.",
  body: `The real agent, not a recording. You are ${FACTS.insured.contact}, texting ${FACTS.broker.agency} for a quote. Flip the phone to Talk to speak with it instead.`,
  note: "All data is synthetic.",
} as const;

/** The recorded test call under the demo card. The conversation itself is in sample-call.json. */
export const LISTEN = {
  label: "Hear it",
  headline: "Or listen to the same owner call.",
} as const;

export type Criterion = {
  /** The judging criterion this answers, in the brief's own words. */
  label: string;
  /** The answer, in one line. */
  title: string;
  /** A decorative photograph at the top of the card, generated with Sogni. In public/home/case. */
  image: string;
  points: readonly string[];
  link?: { href: string; label: string };
};

/** One short answer to each of the four things the judges score. */
export const CASE = {
  label: "The case",
  headline: "How Chaser meets each judging criterion.",
  criteria: [
    {
      label: "Insurance problem",
      title: "Quotes stall on missing paperwork.",
      image: "/home/case/problem.jpg",
      points: [
        "Licensed staff spend their day chasing loss runs and schedules of values",
        "Incomplete submissions come back from the market and the account waits again",
      ],
    },
    {
      label: "Working agent",
      title: "It runs on this page.",
      image: "/home/case/agent.jpg",
      points: [
        "Texts, voice messages and documents go through one public endpoint, POST /api/chat",
        "It never quotes, binds, declines or gives coverage advice; those go to the licensed broker",
      ],
      link: { href: "#demo", label: "Try the live agent" },
    },
    {
      label: "Proven reliability",
      title: "Every answer can be traced and retested.",
      image: "/home/case/reliability.jpg",
      points: [
        "Every model call, tool call and document check is traced to PRISM",
        "Checklists, document checks and appetite are computed by code, not by the model",
        "A dollar figure with no source is withheld",
      ],
      link: { href: "/evals", label: "See the test results" },
    },
    {
      label: "Path to buyers",
      title: "The agency principal buys it.",
      image: "/home/case/buyers.jpg",
      points: [
        "Why now: owners already text, and markets send incomplete submissions back faster",
        "Start with one agency and one class of business, restaurant package, in read-only shadow mode",
        "Production needs the agency’s phone number and management system, SOC 2 and consent to text",
      ],
    },
  ],
} as const satisfies { label: string; headline: string; criteria: readonly Criterion[] };
