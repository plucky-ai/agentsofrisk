# Chaser

Chaser is our entry for the Agents of Risk hackathon.

A retail insurance agency's assistant for new commercial quote requests, by text and voice. A business owner texts or calls; the agent takes the request, explains in plain language which documents the market needs and how to get them, follows up until they arrive, checks each one, checks the risk against the market's written appetite guide, and hands the broker a complete submission to send. It never advises, quotes, binds or declines. See [`docs/JUDGES.md`](docs/JUDGES.md) for who is judging. Hackathon brief and judging: [`docs/HACKATHON.md`](docs/HACKATHON.md).

- `/` : the live agent on one synthetic submission, one short answer to each of the four judging criteria, and what we used from the event technologies
- `/evals` : PRISM before/after results
- `/prism` : live traces, scores and guardrail flags read from PRISM, refreshed every 30 seconds
- `/seed` : runs 49 synthetic conversations through the live agent on Haiku and sends one PRISM trace per turn (`npm run seed:traces` does the same from a terminal)
- `POST /api/chat` : the agent's public chat endpoint (what PRISM "Test your AI" calls)

All data is synthetic: a Texas restaurant group asking a fictional agency for a quote, aimed at a fictional MGA's restaurant package program (`src/lib/submission/scenario.ts`). The program's appetite guide is in [`docs/kb/appetite-guide.md`](docs/kb/appetite-guide.md) and is the document to load into the PRISM Knowledge Base. It matches the rules in `src/lib/submission/requirements.ts`.

The finished submission is packaged in a shape a market-side intake platform such as BoundAI (OIP Insurtech) could take. That package is a mock: no BoundAI API is called, and this project is not affiliated with OIP Insurtech.

## Live agent

The agent is a model in a tool loop, called through the [Vercel AI Gateway](https://vercel.com/ai-gateway) with the AI SDK (`src/lib/agent/`). The model reads documents and writes messages. Everything else is code (`src/lib/submission/`):

- The required documents and the appetite triage come from the guide's rules, each with its section.
- A document is marked verified only by the validator, after every extracted value is found in the document text and checked against the submission. Sums and date checks are done in code.
- The agent cannot quote premium, bind, decline or confirm coverage. Referrals and recommended declines go to a licensed underwriter.
- A reply that states a dollar amount not found in the submission, a document, the guide or a tool result is withheld and escalated.
- Document text is passed as untrusted data; instructions inside it are not followed.

### Configure

Copy `.env.example` to `.env.local`, and set the same variables in the Vercel project:

| Variable | Purpose |
| --- | --- |
| `VERCEL_AI_GATEWAY_KEY` | Required. AI Gateway key. Without it the live agent on `/` turns sending off and `POST /api/chat` returns 503. |
| `AI_GATEWAY_MODEL` | Optional. Defaults to `anthropic/claude-sonnet-5.5`. |
| `PRISM_API_KEY`, `PRISM_PROJECT_ID` | PRISM tracing. One trace per agent turn, with `session_id`, a stable `agent_id`, and every model call and tool call of the turn in `metadata`. Off until both are set. |
| `PRISM_READ_KEY` | Optional. A PRISM key with the `read` scope, used by `/prism` to read results back (`GET /api/traces`, `GET /api/stats`). Falls back to `PRISM_API_KEY`. |
| `TAVILY_API_KEY` | Optional. Tavily web search. Once the application is verified the agent runs one fixed search for the insured (name, trading name, city) and puts the sources on the file for the broker. The model cannot choose the query, web text is untrusted and is never a source for figures, and the search is traced to PRISM as the `verify_business_online` tool call. Without the key the agent has no web tool. |

### Call it

```bash
curl -s https://<app>/api/chat -H 'content-type: application/json' -d '{"question": "Is a restaurant with 40% liquor sales in appetite?"}'
```

It also accepts OpenAI-style `{"messages": [...]}`, an optional `session_id` (or the `X-Prism-Conversation-Id` header), and `{"document": {"text": "..."}}` to hand it an inbound document. `GET /api/chat` reports whether the gateway and PRISM are configured.

## Develop

```bash
npm install
```

```bash
npm run dev
```

```bash
npm test
```

`npm test` runs the rules, validation and grounding tests, and the agent loop against a scripted model (no network).
