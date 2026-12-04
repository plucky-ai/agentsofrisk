/**
 * How each event technology is used, for the home page's "Technology"
 * section.
 *
 * SYSTEMS is one carousel slide per technology: a logo from public/logos, a
 * short headline and one sentence. Keep them that short.
 */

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
