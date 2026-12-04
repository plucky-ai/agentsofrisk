# Voice with ElevenLabs

The claims agent can be asked a question out loud and answers out loud. Voice is a second way in to the same agent, not a second agent.

## What happens in a voice turn

`POST /api/voice` (multipart form, field `audio`) runs three steps in one request:

1. **Speech to text.** The recording goes to ElevenLabs Scribe (`scribe_v2`). The transcript is shown in the run log before anything else happens.
2. **The agent.** The transcript goes to the same `runAgent` as a typed question: same model, tools, claim file and guards. A reply with a dollar amount that cannot be traced to the claim file, a document or a tool result is withheld and escalated, exactly as on the text endpoint.
3. **Text to speech.** The reply that passed the guards is spoken by ElevenLabs (`eleven_multilingual_v2`, chosen because it reads amounts and dates correctly). `toSpeech` in `src/lib/agent/voice.ts` only changes pronunciation (a VIN is read character by character, `§` becomes "section"); a test checks it never changes an amount.

The reply is NDJSON events: `start`, `transcript`, `model`, `tool`, `done`, then `audio` (base64 MP3) or `audio_error`. If speech fails, the written reply still stands.

## What is different on voice

- **Nothing said aloud can verify a document.** The `submit_extraction` tool is not offered on voice turns, so reading a payoff letter over the phone cannot change a document's status.
- **Mishearings are expected.** The agent is told the message is a transcript and to ask the caller to repeat an unclear name, number or date.
- **Press to talk.** The caller presses to start and to stop (30 seconds at most), so background noise in a room does not start a turn.

## Tracing

Every call in a voice turn goes to PRISM under the conversation's `session_id`:

| Call | `agent_id` | Notes |
| --- | --- | --- |
| Speech to text | `aor-voice-io-v1` | Output is the transcript. |
| Agent turn | `aor-claims-followup-v1` | Same as a text turn, with `metadata.channel: "voice"`. |
| Text to speech | `aor-voice-io-v1` | Input is the exact text spoken. |

The speech calls have their own stable agent id so a transcription is not scored as the claims agent's answer. PRISM "Test your AI" keeps testing `POST /api/chat`, the text endpoint behind the voice.

## Configure

Set `ELEVENLABS_KEY` in `.env.local` and in the Vercel project. `ELEVENLABS_VOICE_ID` is optional. `GET /api/chat` reports `voice_configured`.

```bash
curl -sN https://<app>/api/voice -F audio=@question.webm
```

## Status

Built and tested against stand-ins for ElevenLabs and the model (`npm test`, and a browser run of record, transcribe, answer, play). Not yet run with a live ElevenLabs key: do one spoken turn on the deployed site before the pitch, then mark ElevenLabs in the submission.
