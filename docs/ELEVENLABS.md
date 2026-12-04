# ElevenLabs: the voice in the demo phone

The call in the demo on the home page is an orb with two buttons, both ElevenLabs.

- **The microphone button is a live call** (`src/components/demo/LiveCall.tsx`). You speak, the agent answers aloud.
- **The play button is a recorded call** (`src/components/demo/RecordedCall.tsx`): three messages, for a room where nobody can speak into a laptop.

## The live call

A call runs one of two ways. The phone picks when the call starts and says so if it had to fall back.

### Realtime (the default)

One ElevenLabs Realtime session stays open for the whole call, so nobody waits for a turn: the caller just speaks, the voice answers as soon as they stop, and speaking over the voice stops it.

1. **Start.** The browser asks `POST /api/voice/realtime` for a short-lived client secret. The server mints it at `POST /v1/convai/realtime/client_secrets` with the session fixed on it: model `eleven_realtime_v1_mini`, voice Eric, semantic turn detection, the relay instructions and one tool. The API key never reaches the browser.
2. **Talk.** The browser opens `wss://api.elevenlabs.io/v1/convai/realtime` (the OpenAI Realtime protocol) with that secret, streams the microphone up as 24 kHz PCM and plays the voice as it arrives (`src/components/demo/realtime.ts`).
3. **Answer.** The realtime voice is a relay, not a second agent. Its instructions (`src/lib/voice/relay.ts`) give it no knowledge of the file and one tool, `ask_agency`. It says a short line ("One moment, I'm checking your file"), calls the tool with the caller's words, and the browser sends those words to `POST /api/chat` marked `[Voice message from the owner, transcribed]`, exactly as a turn-by-turn call does. Every tool, validator and guard of the agent runs. The agent's reply goes back as the tool result and the voice reads it.

What this does and does not speed up: the waits for recording, upload, transcription and audio download are gone, and the caller hears an acknowledgement at once. The agent itself still takes as long as it takes (about 10 seconds on the recorded call's first turn); the voice fills that time instead of leaving silence.

**The check on the voice.** Because a model reads the reply aloud, it could reword it. After each turn the browser compares the figures the voice said with the agent's written reply and the caller's own words (`unbackedNumbers`). A spoken figure of 10 or more that is in neither is shown on the phone ("The voice said a figure that is not in the agent's written reply") and recorded on the trace. The written reply under the orb is always the agent's own text.

### Turn by turn (the fallback)

Used when realtime is switched off (`ELEVENLABS_REALTIME=off`), when ElevenLabs refuses the session (Realtime models are still rolling out to workspaces), or when the browser cannot stream the microphone. Each exchange is three steps. The agent in the middle is the same one the text thread uses.

1. **Hear.** The browser records the microphone until the caller pauses (or taps the orb) and posts the audio to `POST /api/voice/listen`. The server sends it to ElevenLabs speech to text (`scribe_v2`) and returns the transcript.
2. **Answer.** The transcript goes to `POST /api/chat`, marked `[Voice message from the owner, transcribed]`. Every tool, validator and guard runs exactly as for a text. A spoken message can never verify a document: documents still have to arrive as documents.
3. **Speak.** The reply goes to `POST /api/voice/speak`, which streams ElevenLabs text to speech (`eleven_flash_v2_5`, voice Eric) back to the browser. The words spoken are the agent's reply as written. Only marks a voice cannot read are changed (a section sign is said as "section", list bullets and emphasis marks are dropped).

Then the phone listens again until the caller ends the call. The sample message buttons always use steps 2 and 3, for a room without a microphone.

### Setup

Set `ELEVENLABS_KEY` on the server (Vercel project environment variables, and `.env.local` for local work). Without it the microphone button is turned off and says why; nothing is simulated. `GET /api/chat` reports `voice_configured`. `ELEVENLABS_STT_MODEL` and `ELEVENLABS_TTS_MODEL` override the turn-by-turn models. For realtime: `ELEVENLABS_REALTIME=off` turns it off, `ELEVENLABS_REALTIME_MODEL` picks the model (`eleven_realtime_v1_max` follows instructions more closely and is slower) and `ELEVENLABS_REALTIME_VOICE` picks the voice by library name. If ElevenLabs does not accept the voice name, the call uses the model's default voice.

The realtime path was built from the ElevenLabs documentation and checked in a browser against a scripted stand-in for the session, not yet against ElevenLabs itself. On the first deploy, make one call and confirm the phone says "Listening. Just speak." and not "Realtime voice is not available".

### Tracing

Each speech step sends its own PRISM trace in the conversation's `session_id`, under the stable agent id `aor-voice-io-v1` (model `elevenlabs/<model>`, `metadata.step` is `speech_to_text` or `text_to_speech`, failures included with `metadata.error`). The agent turn between them is traced as usual under `aor-submission-intake-v1` with `source: demo-voice`. The speech steps have their own agent id so that a transcript or an audio placeholder is never scored as an agent reply.

A realtime call sends two more steps under the same id. `realtime_start` records each secret issued or refused. `realtime_turn` is one per turn, reported by the browser through `POST /api/voice/realtime/trace` because the audio does not pass through our server: what ElevenLabs heard, what the voice said, the agent reply it was relaying (`metadata.relayed_reply`), the time from the end of the caller's speech to the first sound, and `metadata.unbacked_numbers`, which is also set as the trace's error when the voice said a figure the agent did not write.

### When it fails

- No key, a rejected key or an ElevenLabs error: the phone shows which step failed. A failed transcription sends nothing to the agent. A failed read-aloud leaves the written reply on screen and waits for a tap instead of listening again.
- A realtime session that cannot start: the phone says why and the call takes turns instead. One that drops mid-call (or reaches its 10 minute limit) ends the call with a note.
- The agent failing on a realtime call: the voice is told there was an error and says it could not reach the file. It is instructed not to guess.
- Turn by turn, nothing heard for 10 seconds, or a transcript with no words: nothing is sent.
- Limits: a recording up to 4 MB (messages stop at 45 seconds), spoken text up to 2,500 characters.

### Not done yet

There is no phone number: the call is in the browser. On a realtime call the microphone stays open while the voice speaks, relying on the browser's echo cancellation; on loud laptop speakers the voice can interrupt itself, so use a headset for the demo or set `ELEVENLABS_REALTIME=off`. The voice endpoints are public and unauthenticated like `/api/chat`, limited only by size and the 10 minute session limit, so the key's quota is exposed to anyone who finds them; add a rate limit or Clerk before leaving this up after the event.

## The recorded call

- **The owner's side is a script.** The three messages are the demo's own first text (`FIRST_TEXT` in `src/components/demo/LiveAgent.tsx`) and two voice messages a busy owner might leave. There is no real person or business.
- **The assistant's replies are the live agent's.** The messages were sent in order to the deployed `POST /api/chat`, each marked as a transcribed voice message, with the submission state carried from turn to turn. The replies and the tool calls behind them are saved unedited in `src/content/sample-call.json` (session `home-voice-sample-2026-12-04-00-11-05`, agent `aor-submission-intake-v1`, recorded Dec 4, 2026).
- **The audio is ElevenLabs text to speech** (model `eleven_v4`; voice River for the owner, Eric for the assistant), generated from exactly those texts. Files are in `public/home/sample-call/`, re-encoded to 64 kbps mono.

To redo it:

1. Send the three messages to `/api/chat` in order, passing back `state` and the earlier messages each time, and save each `reply` and `trace.steps`.
2. Generate speech for each message and reply with ElevenLabs, one clip each.
3. Replace the six MP3 files and update `src/content/sample-call.json` (texts, tools, durations, date).

If the agent's wording changes, redo both the text and the audio together so what is heard always matches what is shown.
