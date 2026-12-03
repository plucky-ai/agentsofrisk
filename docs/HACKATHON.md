# Agents of Risk — Hackathon Brief

Insurance AI Build & Pitch · Block Convey × Christopher Martinez · Dec 3, 2026 ([Luma](https://luma.com/x3zis13e))

This file is the source of truth for **what we are optimizing for**. Every coding agent working in this repo should read it before planning work. Redeem codes, API keys and Wi-Fi details are intentionally **not** in this repo — get them from the Hacker Hub "Guides" tab and keep keys in `.env.local` (gitignored).

---

## 1. How we are judged

Each judge scores every criterion 1–5. Criteria are weighted to a total out of 100. Final score = average across judges.

Finalists give a **3-minute pitch + 1 minute Q&A**, showing the agent working **live**, with **PRISM traces and before/after open**.

| Weight | Criterion | What judges want |
| --- | --- | --- |
| 25% | **01 · Insurance problem** | A real workflow that carriers, MGAs or brokers would pay to fix. Specific beats generic. |
| 25% | **02 · Working agent** | A live demo of the agent doing the job end to end — not slides, not a mockup. |
| 25% | **03 · Proven reliability** | PRISM traces and before-and-after tests that show where it broke and that the fix worked. |
| 25% | **04 · Path to buyers** | Who buys it, why now, and what it would take to get into production. |

**Tie-breaker** (1–5, not added to total): the agent judges would trust most in front of a real policyholder. *A demo that can prove it works beats one that got lucky.*

### What this means for engineering decisions

- **Pick one narrow, real insurance workflow** (e.g. FNOL intake, COI review, submission triage for an MGA, policy Q&A for a policyholder, endorsement requests) and do it end to end. Depth > breadth.
- **The live demo must not flake.** Prefer deterministic tool calls, structured outputs, validation of numbers (limits, deductibles, dates, premiums), and graceful refusals over clever-but-fragile behavior.
- **Every model/tool call must be traced to PRISM** with a `session_id` per conversation/job and a stable `agent_id`. No untraced code paths in the demo flow.
- **Keep a documented before/after**: the failing PRISM test, the fix (prompt/guardrail/code), and the re-test passing. Bump `agent_id` (e.g. `…-v1` → `…-v2`) when deploying the fix.
- **Trustworthiness is a feature**: cite source documents, show what the agent is/isn't allowed to do, ask for confirmation before consequential actions, escalate to a human when unsure. Auth/permissions (Clerk) help here.
- **Deploy early** to a public HTTPS URL — PRISM "Test your AI" cannot reach localhost.

---

## 2. Hard requirements (no exceptions)

1. **PRISM by Block Convey** — one workspace per team, traces flowing, Knowledge Base populated, a "Test your AI" run that is fully checked (no "Not checked"), at least one failure fixed and **"Re-test the same tests"** run.
2. **Merget** — must be used, and the submission must explain how (merge queue for our agents' PRs).
3. **Social post** — team photo at the event posted on LinkedIn (or similar), link added to the submission. *No post, no participation.* Template is in the Submit tab.
4. **Submission explains how we used both PRISM and Merget.**
5. **Data rules** — public, synthetic or partner data only. No real personal data, customer data or credentials. Test only our own AI.

---

## 3. Prizes

| Prize | Reward |
| --- | --- |
| 1st place | $500 + PRISM Scale 3 mo + ElevenLabs Pro 3 mo per member |
| 2nd place | PRISM Scale 3 mo |
| 3rd place | PRISM Growth 3 mo |
| Best Use of Merget | $500, chosen by Ved Kulkarni (Merget founder) — scored 1–5 separately |
| Best Project Built with ElevenLabs | ElevenLabs Scale 3 mo per member — only teams that marked ElevenLabs |
| Every builder | 1 month ElevenLabs Creator |

Stacking: a team can win an overall place **and** a sponsor prize (up to $1,000).
PRISM tie-break: best PRISM bug report with a trace id.

### Judges

Lucía Mari Sanguino (CEO, AIVA) · Paula Rodríguez Jou (CTO, AIVA) · Delli Bhaskar Jagadeesan, CPCU (Guidewire) · Harshel Bahl (Delightful AI) · Ved Kulkarni (Merget) · Mykyta Svyrydenko (Preql) · Shivam Jha (BoundAI / OIP Insurtech) · Román Vázquez Lorenzo (Bain & Company — tech due diligence, tests AI agents incl. evals) · Sai Dhruv (Twinning Labs) · Yannick Bierens (Binder)

The panel mixes insurance-core (Guidewire, CPCU), insurtech founders, and eval/due-diligence people. Expect questions on accuracy, evals, and production readiness.

---

## 4. Sponsor integration notes

### PRISM by Block Convey (required)

Records every model call, tool call, retrieval step and decision; writes tests from our documents; flags wrong numbers and risky answers. Docs: https://blockconvey.com/docs · Sign up: https://prism.blockconvey.com/signup

Setup order:
1. One person creates the team workspace and confirms email.
2. Redeem the event code **before** inviting (Settings → Billing & usage → "Have a code?").
3. Teammates create accounts, then get invited. One workspace per team.
4. Connect the AI: copy project ID (Settings → Project), create an API key.
   - **TypeScript (our stack): no npm package — do one HTTP POST after each model response.** Alternatively, point direct Anthropic/OpenAI/Gemini calls at the PRISM proxy base URL. OpenTelemetry also works.
   - Auth header: `X-PRISMtrace-Key: pt-sk-…`
5. Name traces: one `session_id` per conversation/job, a **stable** `agent_id` (not generated per request).
6. Verify in **Connection health**.
7. Add documents to the **Knowledge Base** (.txt .md .pdf .docx .html .csv .json) — PRISM writes tests from them.
8. Expose a public HTTPS chat endpoint, e.g. `https://<app>/api/chat`.
9. Run **Test your AI** → review → "Yes, test this".
10. Fix one failure: "Copy the fix" → apply to prompt/code → redeploy with **new `agent_id`** → "Re-test the same tests".

Optional bonuses: PRISM MCP in Claude Code/Cursor (Developers → AI assistant (MCP)); Conversation check (simulated customers); custom Evaluators scoring old vs. new version.

Troubleshooting: 401 → wrong header/key; traces but no conversations → missing `session_id`; one agent shows as many → unstable `agent_id`; Test can't reach app → needs public https chat URL + at least one KB doc; "Not checked" → connection problem, fix and rerun. Voice agents on ElevenLabs: trace via the ElevenLabs connector + post-call webhook, and test the text endpoint behind the voice.

PRISM does not supply a model. Tracing is free; 200 traces/day auto-scored per workspace.

### Merget (required — and $500 prize)

Merge queue that uses static analysis to detect, order and resolve conflicting PRs from coding agents. https://merget.ai

- Repo is connected via the Merget GitHub App; Queue mode on; check target branch under Configure.
- **Workflow for agents:** work on a branch → open a PR (or mark draft Ready for review) → it queues automatically → merge from Merge Queues ("Merge N PRs"). Do not merge PRs around the queue.
- GitHub Actions should run required checks on pushes to `merget/queue/**` so CI tests the batch.
- Merget MCP (Streamable HTTP): `https://sema.merget.ai/mcp` (Settings → Agents → "Onboard your agent to Merget").
- Keep notes on how parallel agents + Merget resolved conflicts — that's the submission story for "Best Use of Merget".

### Block Convey models (optional model provider)

OpenAI-compatible API, model `blockconvey-research` (main), `blockconvey-code` optional.
Base URL: `https://rxxwmyrh6f6rntlrs6hqtsgpau0fzoim.lambda-url.us-east-1.on.aws/v1`
- Send `"thinking": false` for speed; client timeouts ≥ 8 minutes.
- Limits: 20 req/min/key, 2M tokens/day/key, $20 per team, 32k context, text only. Served Thu 4–10 PM ET.
- Key in env var `BLOCKCONVEY_API_KEY`, never in the repo. Errors: 401 bad key, 403 paused, 429 limit, 503/504 retry.

### Tavily (optional)

Real-time web search/extraction for agents. 8,000 free credits via the event redeem link.

### ElevenLabs (optional — separate prize)

Voice agents. If we go voice, mark ElevenLabs in the submission, trace via the ElevenLabs connector + post-call webhook, and keep a text endpoint for PRISM testing.

### Clerk (optional)

Auth & permissions: who the policyholder is, what documents they can see, what the agent may do for them. Strengthens the "trust in front of a real policyholder" tie-breaker. Docs: https://clerk.com/docs/guides/ai/overview

---

## 5. Submission checklist

- [ ] Insurance problem statement: who has the pain (carrier / MGA / broker), the specific workflow, cost of doing it today
- [ ] Live, deployed agent at a public HTTPS URL, end-to-end demo path rehearsed
- [ ] PRISM: traces with `session_id` + stable `agent_id`, KB docs uploaded, "Test your AI" run fully checked
- [ ] PRISM: at least one failure fixed, new `agent_id`, "Re-test the same tests" passing — screenshots/trace ids saved
- [ ] Merget: repo connected, PRs merged through the queue, write-up of how we used it
- [ ] Path to buyers: buyer persona, why now, what production needs (integrations e.g. Guidewire, compliance, auth, evals)
- [ ] Team photo social post link
- [ ] (Optional) ElevenLabs marked if used; PRISM bug report with trace id
