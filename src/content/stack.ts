/**
 * How the project is built and which event systems it uses, for the home
 * page's "How we build it" section.
 *
 * Every figure in BUILD comes from this repository's history on GitHub
 * (pull requests 1 to 8, first commit 29b839c to merge 1593f41). The evidence
 * and how to recount it are in docs/MERGET.md. Recount before changing them.
 *
 * A system's status says what is true today, not what is intended: only
 * mark something "In use" once it runs.
 */

export const BUILD = {
  label: "How we build it",
  headline: "Seven pull requests merged in the first two hours.",
  lede: "Several coding agents work on this repository at once. Merget’s merge queue puts their pull requests in order, resolves the conflicts between them and records what it did.",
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
  safety: {
    title: "Why the merge can be trusted.",
    points: [
      {
        title: "The conflict was resolved with a written record.",
        body: "Commit 14f8e62 lists the file, both sides’ changes, the three regions it dropped and the checks the result passed.",
      },
      {
        title: "The result is checked, not just produced.",
        body: "Merget confirmed the resolution stayed inside the conflicted file, kept both sides’ dependencies and left every line git merged on its own unchanged.",
      },
      {
        title: "Each queue batch runs our checks.",
        body: "Lint, the test suite and a production build run on every pull request and on every Merget queue branch.",
      },
    ],
  },
  whyIntake: {
    title: "Why it matters for submission intake.",
    body: "Appetite rules, document checklists and prompts decide what a business owner is told. When several agents change them in the same hour, each change still lands in order, tested, with a record an agency principal can read.",
  },
} as const;

export type SystemStatus = "In use" | "Built, not yet run" | "Planned" | "Not in use";

export const SYSTEMS: {
  headline: string;
  lede: string;
  rows: readonly { name: string; kind: "Required" | "Optional"; intake: string; status: SystemStatus; detail: string }[];
} = {
  headline: "Each event system, in submission intake.",
  lede: "What each one does when a business owner asks their agency for a quote, and whether it runs today.",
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
      status: "Planned",
      detail: "Web text would be treated as untrusted, like any document.",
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
