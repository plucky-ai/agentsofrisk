/**
 * How each event technology is used, for the home page's "Technology"
 * section.
 *
 * Every figure in MERGET comes from this repository's history on GitHub
 * (pull requests 1 to 8, first commit 29b839c to merge 1593f41). The evidence
 * and how to recount it are in docs/MERGET.md. Recount before changing them.
 *
 * A system's status says what is true today, not what is intended: only
 * mark something "In use" once it runs.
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

export type SystemStatus = "In use" | "Built, not yet run" | "Planned" | "Not in use";

export const SYSTEMS: {
  label: string;
  headline: string;
  lede: string;
  rows: readonly { name: string; kind: "Required" | "Optional"; intake: string; status: SystemStatus; detail: string }[];
} = {
  label: "Technology",
  headline: "How we used each technology.",
  lede: "What each event technology does when a business owner asks their agency for a quote, and whether it runs today.",
  rows: [
    {
      name: "PRISM",
      kind: "Required",
      intake:
        "One session per conversation. Every model call, tool call and document check is recorded, so the broker can replay why a file was held for review. The target market’s appetite guide goes in the Knowledge Base and PRISM writes tests from it.",
      status: "Built, not yet run",
      detail: "Tracing is in the agent. No traces sent and no test run yet.",
    },
    {
      name: "Merget",
      kind: "Required",
      intake:
        "Changes to appetite rules, document checklists and prompts merge through the queue, in order, with the checks run on the batch.",
      status: "In use",
      detail: "Three pull requests merged and one conflict resolved.",
    },
    {
      name: "Tavily",
      kind: "Optional",
      intake:
        "Checks the insured against the public web: that the business exists and that its website matches the operations on the application. A mismatch goes to the broker with the source.",
      status: "Built, not yet run",
      detail: "One fixed search per quote request, traced as a tool call. Web text is treated as untrusted, like any document.",
    },
    {
      name: "Clerk",
      kind: "Optional",
      intake:
        "Signs agency staff in. A broker sees only their own clients, and only a licensed broker can act on a file held for review.",
      status: "Planned",
      detail: "The demo runs on one synthetic submission with no sign-in.",
    },
    {
      name: "ElevenLabs",
      kind: "Optional",
      intake:
        "A real phone line and a natural voice for owners. The test call on this page is read aloud by ElevenLabs. The live demo takes and plays voice messages with the browser’s own speech, through the same agent and checks.",
      status: "In use",
      detail: "Voices the recorded test call. Not yet the voice of the live demo; PRISM tests the text endpoint.",
    },
    {
      name: "Block Convey models",
      kind: "Optional",
      intake:
        "A second model to cross-check figures the main model reads from loss runs and schedules of values.",
      status: "Not in use",
      detail: "Text only, so it could not read scanned documents.",
    },
  ],
};
