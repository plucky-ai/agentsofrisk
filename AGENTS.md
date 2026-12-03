<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Hackathon context: Agents of Risk (read first)

This repo is our entry for **Agents of Risk**, an insurance AI build & pitch hackathon. Full brief, sponsor setup and submission checklist: [`docs/HACKATHON.md`](docs/HACKATHON.md). Who the judges are and what each is likely to look for: [`docs/JUDGES.md`](docs/JUDGES.md). Optimize every decision for the judging below.

### Judging (each 25%, scored 1–5 by every judge, averaged)

1. **Insurance problem** — a real workflow carriers, MGAs or brokers would pay to fix. Specific beats generic.
2. **Working agent** — live end-to-end demo, not slides or mockups.
3. **Proven reliability** — PRISM traces + before/after tests showing where it broke and that the fix worked.
4. **Path to buyers** — who buys it, why now, what it takes to reach production.

Tie-breaker: the agent judges would most trust in front of a real policyholder. A demo that can *prove* it works beats one that got lucky.

### Rules for coding agents in this repo

- **Trace everything to PRISM.** Every model call, tool call and retrieval in the agent flow sends a trace with one `session_id` per conversation/job and a **stable** `agent_id` (bump the version suffix, e.g. `-v1` → `-v2`, only when deploying a fix). TypeScript has no PRISM npm package: POST to the PRISM API after each response with header `X-PRISMtrace-Key`, or route direct LLM calls through the PRISM proxy base URL.
- **Expose a public chat endpoint** (e.g. `POST /api/chat`) that PRISM "Test your AI" can hit. Deploy early; localhost doesn't count.
- **Reliability over cleverness.** Use structured outputs, validate numbers (limits, deductibles, premiums, dates) against source documents, cite sources, refuse or escalate when unsure, confirm before consequential actions. No flaky demo paths.
- **Keep the before/after story.** When fixing a PRISM-reported failure, note the failing test, the fix and the re-test result (trace ids) in `docs/` so it can go in the pitch.
- **Merget is required.** Work on a branch and open PRs; they merge through the Merget queue. Don't bypass the queue. CI should run required checks on `merget/queue/**`.
- **Data:** public, synthetic or partner data only. No real personal/customer data. **Never commit secrets** — API keys live in `.env.local` (gitignored). Event redeem codes are not to be shared outside the event; keep them out of the repo.
- Optional sponsors (don't add unless the team decides): Block Convey models (OpenAI-compatible, `"thinking": false`), Tavily search, ElevenLabs voice (separate prize), Clerk auth/permissions.
