# ElevenLabs: the test call on the home page

The "Hear it" section on the home page plays a three-message call between a restaurant owner and the agency's assistant. ElevenLabs reads both sides aloud. This is how it was made, so it can be redone when the agent changes.

## What is real and what is not

- **The owner's side is a script.** The three messages are the demo page's own first text and its two sample voice messages (`FIRST_TEXT` and `VOICEMAILS` in `src/components/demo/LiveAgent.tsx`). There is no real person or business.
- **The assistant's replies are the live agent's.** The messages were sent in order to the deployed `POST /api/chat`, each marked as a transcribed voice message the way the demo page marks them, with the submission state carried from turn to turn. The replies and the tool calls behind them are saved unedited in `src/content/sample-call.json` (session `home-voice-sample-2026-12-04-00-11-05`, agent `aor-submission-intake-v1`, recorded Dec 4, 2026).
- **The audio is ElevenLabs text to speech** (model `eleven_v4`; voice River for the owner, Eric for the assistant), generated from exactly those texts. Files are in `public/home/sample-call/`, re-encoded to 64 kbps mono.

## To redo it

1. Send the three messages to `/api/chat` in order, passing back `state` and the earlier messages each time, and save each `reply` and `trace.steps`.
2. Generate speech for each message and reply with ElevenLabs, one clip each.
3. Replace the six MP3 files and update `src/content/sample-call.json` (texts, tools, durations, date).

If the agent's wording changes, redo both the text and the audio together so what is heard always matches what is shown.

## Not done yet

The live demo at `/demo` still uses the browser's own speech for voice messages. ElevenLabs is not yet the voice of the live agent, and there is no phone line.
