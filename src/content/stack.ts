/**
 * How each event technology is used, for the home page's "Technology"
 * section.
 *
 * Every figure in MERGET comes from this repository's history on GitHub
 * (pull requests 1 to 8, first commit 29b839c to merge 1593f41). The evidence
 * and how to recount it are in docs/MERGET.md. Recount before changing them.
 *
 * SYSTEMS is one carousel slide per technology: a logo from public/logos, a
 * short headline and one sentence. Keep them that short.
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

export const SYSTEMS: {
  label: string;
  headline: string;
  lede: string;
  slides: readonly { id: SystemId; name: string; logo: string; title: string; body: string }[];
} = {
  label: "Technology",
  headline: "What we used.",
  lede: "Four event technologies, and the one job each does.",
  slides: [
    {
      id: "prism",
      name: "PRISM",
      logo: "/logos/prism.svg",
      title: "Records every step.",
      body: "Each model call, tool call and document check is traced, so a broker can replay why a file was held.",
    },
    {
      id: "merget",
      name: "Merget",
      logo: "/logos/merget.svg",
      title: "Merges our agents\u2019 work.",
      body: "Several coding agents build this at once. One queue orders their pull requests and resolves the conflicts.",
    },
    {
      id: "tavily",
      name: "Tavily",
      logo: "/logos/tavily.svg",
      title: "Checks the business is real.",
      body: "Searches the public web to confirm the business exists and matches the application.",
    },
    {
      id: "elevenlabs",
      name: "ElevenLabs",
      logo: "/logos/elevenlabs.svg",
      title: "Gives the agent a voice.",
      body: "Reads the test call on this page aloud, in a natural voice.",
    },
  ],
};
