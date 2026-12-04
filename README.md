# Agents of Risk

AI follow-up agent for P&C claims documentation. Hackathon brief and judging: [`docs/HACKATHON.md`](docs/HACKATHON.md).

- `/` : problem, buyers, ROI and path to production
- `/demo` : the live agent, plus a scripted walkthrough of the whole claim
- `/evals` : PRISM before/after results
- `POST /api/chat` : the agent's public chat endpoint (what PRISM "Test your AI" calls)
- `POST /api/voice` : one spoken turn with the same agent, on ElevenLabs ([`docs/ELEVENLABS.md`](docs/ELEVENLABS.md))

## Live agent

The agent is a model in a tool loop, called through the [Vercel AI Gateway](https://vercel.com/ai-gateway) with the AI SDK (`src/lib/agent/agent.ts`). The model reads inbound documents and writes messages. Everything else is code (`src/lib/agent/state.ts`, `src/lib/claims/`):

- A document is marked verified only by the validator, after every extracted value is found in the document text and checked against the claim file.
- Settlement math is computed from verified documents and goes to the adjuster as a proposal. There is no payment tool. Negative equity is escalated.
- A reply that quotes a dollar amount not found in the claim file, a document or a tool result is withheld and escalated.
- Document text is passed as untrusted data; instructions inside it are not followed.

### Configure

Copy `.env.example` to `.env.local`, and set the same variables in the Vercel project:

| Variable | Purpose |
| --- | --- |
| `VERCEL_AI_GATEWAY_KEY` | Required. AI Gateway key. Without it `/demo` turns sending off and `POST /api/chat` returns 503. |
| `AI_GATEWAY_MODEL` | Optional. Defaults to `anthropic/claude-sonnet-5.5`. |
| `ELEVENLABS_KEY` | Optional. Turns on voice: "Ask by voice" at `/demo` and `POST /api/voice`. Without it the button is hidden and the endpoint returns 503. |
| `ELEVENLABS_VOICE_ID` | Optional. Voice for spoken replies. |
| `PRISM_API_KEY`, `PRISM_PROJECT_ID` | PRISM tracing. One trace per agent turn, with `session_id`, `agent_id` `aor-claims-followup-v1`, and every model call and tool call of the turn in `metadata`. Off until both are set. |

### Call it

```bash
curl -s https://<app>/api/chat -H 'content-type: application/json' -d '{"question": "What is still outstanding on this claim and why is each item required?"}'
```

It also accepts OpenAI-style `{"messages": [...]}`, an optional `session_id` (or the `X-Prism-Conversation-Id` header), and `{"document": {"text": "..."}}` to hand it an inbound document. The JSON reply has `reply`, `session_id`, `state` and `trace.steps` (tool, input, output, status). `GET /api/chat` reports whether the gateway, PRISM and voice are configured.

```bash
npm test
```

runs the rules, validation and grounding tests, and the agent loop against a scripted model (no network).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `src/app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
