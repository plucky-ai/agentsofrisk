# ElevenLabs: the voice in the demo phone

The call in the demo on the home page is an orb with two buttons, both ElevenLabs.

- **The microphone button is a live call** (`src/components/demo/LiveCall.tsx`). You speak, the agent answers aloud.
- **The play button is a recorded call** (`src/components/demo/RecordedCall.tsx`): three messages, for a room where nobody can speak into a laptop.

## The live call

Each exchange is three steps. The agent in the middle is the same one the text thread uses.

1. **Hear.** The browser records the microphone until the caller pauses (or taps the orb) and posts the audio to `POST /api/voice/listen`. The server sends it to ElevenLabs speech to text (`scribe_v2`) and returns the transcript.
2. **Answer.** The transcript goes to `POST /api/chat`, marked `[Voice message from the owner, transcribed]`. Every tool, validator and guard runs exactly as for a text. A spoken message can never verify a document: documents still have to arrive as documents.
3. **Speak.** The reply goes to `POST /api/voice/speak`, which streams ElevenLabs text to speech (`eleven_flash_v2_5`, voice Eric) back to the browser. The words spoken are the agent's reply as written. Only marks a voice cannot read are changed (a section sign is said as "section", list bullets and emphasis marks are dropped).

Then the phone listens again until the caller ends the call. The sample message buttons skip step 1 for a room without a microphone; steps 2 and 3 are still live.

### Setup

Set `ELEVENLABS_KEY` on the server (Vercel project environment variables, and `.env.local` for local work). Without it the microphone button is turned off and says why; nothing is simulated. `GET /api/chat` reports `voice_configured`. `ELEVENLABS_STT_MODEL` and `ELEVENLABS_TTS_MODEL` override the models.

### Tracing

Each speech step sends its own PRISM trace in the conversation's `session_id`, under the stable agent id `aor-voice-io-v1` (model `elevenlabs/<model>`, `metadata.step` is `speech_to_text` or `text_to_speech`, failures included with `metadata.error`). The agent turn between them is traced as usual under `aor-submission-intake-v1` with `source: demo-voice`. The speech steps have their own agent id so that a transcript or an audio placeholder is never scored as an agent reply.

### When it fails

- No key on the server: the microphone button is off and says why. The recorded call still plays.
- A live step fails during a call (ElevenLabs rejects the key, runs out of quota or errors on speech to text or text to speech, or the agent does not answer): the call ends and the recorded call starts playing as the backup. A line under the orb says the live call stopped, which step failed, and that what is playing is a recording. A failed transcription sends nothing to the agent. Nothing recorded is ever presented as live. The microphone button starts a new live call.
- The six recorded clips are fetched into memory when the page loads, so the backup still plays if the network drops afterwards.
- Nothing heard for 10 seconds, or a transcript with no words: nothing is sent.
- Limits: a recording up to 4 MB (messages stop at 45 seconds), spoken text up to 2,500 characters.

### Not done yet

There is no phone number: the call is in the browser. The two voice endpoints are public and unauthenticated like `/api/chat`, limited only by size, so the key's quota is exposed to anyone who finds them; add a rate limit or Clerk before leaving this up after the event.

## The recorded call

- **The owner's side is a script.** The three messages are the demo's own first text (`FIRST_TEXT` in `src/components/demo/LiveAgent.tsx`) and two voice messages a busy owner might leave. There is no real person or business.
- **The assistant's replies are the live agent's.** The messages were sent in order to the deployed `POST /api/chat`, each marked as a transcribed voice message, with the submission state carried from turn to turn. The replies and the tool calls behind them are saved unedited in `src/content/sample-call.json` (session `home-voice-sample-2026-12-04-00-11-05`, agent `aor-submission-intake-v1`, recorded Dec 4, 2026).
- **The audio is ElevenLabs text to speech** (model `eleven_v4`; voice River for the owner, Eric for the assistant), generated from exactly those texts. Files are in `public/home/sample-call/`, re-encoded to 64 kbps mono.

To redo it:

1. Send the three messages to `/api/chat` in order, passing back `state` and the earlier messages each time, and save each `reply` and `trace.steps`.
2. Generate speech for each message and reply with ElevenLabs, one clip each.
3. Replace the six MP3 files and update `src/content/sample-call.json` (texts, tools, durations, date).

If the agent's wording changes, redo both the text and the audio together so what is heard always matches what is shown.
