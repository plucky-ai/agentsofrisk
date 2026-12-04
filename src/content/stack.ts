/**
 * How each event technology is used, for the home page's "Technology"
 * section.
 *
 * Every figure in MERGET comes from this repository's history on GitHub
 * (pull requests 1 to 8, first commit 29b839c to merge 1593f41). The evidence
 * and how to recount it are in docs/MERGET.md. Recount before changing them.
 *
 * SYSTEMS is one carousel slide per technology: a logo from public/logos, a
 * headline, two sentences, two points and a link into the demo. Keep the
 * claims to what the build does.
 */

export const MERGET = {
  title: "Merget, in the first two hours.",
  body: "Several coding agents work on this repository at once. Merget’s merge queue puts their pull requests in order, resolves the conflicts between them and records what it did.",
  facts: [
    {
      figure: "4,746 lines",
      title: "Written and merged in 1 hour 59 minutes.",
      body: "Seven pull requests, from the first commit to the seventh merge. The count leaves out the lockfile and images.",
    },
    {
      figure: "3 through the queue",
      title: "Merged by Merget, not by hand.",
      body: "Pull requests 5, 6 and 8 hold 1,421 of those lines. The first four were merged by hand, one at a time.",
    },
    {
      figure: "1 conflict",
      title: "Resolved in the queue, in 4 minutes.",
      body: "A redesign had rewritten the home page while the live agent’s pull request edited the same file. Merget merged the two and landed it 4 minutes after the pull request opened.",
    },
  ],
} as const;

export type SystemId = "prism" | "merget" | "tavily" | "elevenlabs";

type Slide = {
  id: SystemId;
  name: string;
  logo: string;
  title: string;
  body: string;
  points: readonly string[];
  cta: { label: string; href: string };
};

const TRY = { label: "Try the live agent", href: "#demo" };

export const SYSTEMS: { label: string; headline: string; lede: string; slides: readonly Slide[] } = {
  label: "Technology",
  headline: "What we used.",
  lede: "Four event technologies, and the job each one does when a business owner asks for a quote.",
  slides: [
    {
      id: "prism",
      name: "PRISM",
      logo: "/logos/prism.svg",
      title: "Records every step.",
      body: "Each conversation is one PRISM session. Every model call, tool call and document check is traced, so a broker can replay why a file was held for review.",
      points: ["One session for each conversation", "Tests written from the appetite guide"],
      cta: TRY,
    },
    {
      id: "merget",
      name: "Merget",
      logo: "/logos/merget.svg",
      title: "Merges our agents’ work.",
      body: "Several coding agents build this repository at the same time. Merget’s queue puts their pull requests in order, resolves the conflicts between them and runs the checks on the batch.",
      points: ["Three pull requests through the queue", "One conflict resolved in 4 minutes"],
      cta: TRY,
    },
    {
      id: "tavily",
      name: "Tavily",
      logo: "/logos/tavily.svg",
      title: "Checks the business is real.",
      body: "Tavily runs one fixed search of the public web for the business on the application. A source that names the business and its city counts as found. Anything less is inconclusive.",
      points: ["The broker gets the result, with links to the sources", "Web text is treated as untrusted, like any document"],
      cta: TRY,
    },
    {
      id: "elevenlabs",
      name: "ElevenLabs",
      logo: "/logos/elevenlabs.svg",
      title: "Gives the agent a voice.",
      body: "Many owners would rather call than type. ElevenLabs reads the test call on this page aloud, both sides, in natural voices.",
      points: ["The replies are what the live agent answered", "The same agent and checks sit behind the voice"],
      cta: { label: "Hear the test call", href: "#listen" },
    },
  ],
};
