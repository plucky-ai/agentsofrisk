/**
 * How each event technology is used, for the home page's "Technology"
 * section.
 *
 * SYSTEMS is one carousel slide per technology: a logo from public/logos, a
 * headline, two sentences, two points and a link into the demo. Keep the
 * claims to what the build does.
 */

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

/**
 * What PRISM reported on our own project (aor-submission-intake-v1), copied
 * from PRISM on the date below and drawn on the PRISM slide. These are real
 * results from the synthetic test conversations, not sample numbers: when you
 * refresh them, change the date and the trace ids with them. /prism shows the
 * same project live.
 */
export const PRISM_FINDINGS = {
  asOf: "Dec 4, 2026",
  stats: [
    { value: "52", label: "traces scored" },
    { value: "81", label: "quality, of 100" },
    { value: "5", label: "flagged for review" },
  ],
  /** PRISM's review flags, in short. `fault` marks the one where the agent itself fell short. */
  flags: [
    { traces: "98337194", text: "Liquor sales: owner said 22%, document says 41%" },
    { traces: "9ee35e98", text: "Claims: owner said 2, the loss runs show 3" },
    { traces: "c135c823, e1a1e2c2, 21ba7085", text: "3 replies left the owner with no next step", fault: true },
  ],
} as const;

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
      body: "Many owners would rather call than type. On a live call in the demo phone, an ElevenLabs realtime session hears the owner and speaks without a wait between turns. What it says about the quote comes from the agent.",
      points: ["Every figure the voice says is checked against the agent's written reply", "The same agent and checks sit behind the voice"],
      cta: { label: "Call the agent", href: "#demo" },
    },
  ],
};
