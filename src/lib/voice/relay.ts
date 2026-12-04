// The realtime call's voice is a relay, not a second agent. ElevenLabs Realtime
// hears the owner, takes turns and speaks; what it says about the submission
// comes from the same agent the text thread uses, through one tool. Pure
// functions and constants only, so the browser and the server share them.

import { numbersIn } from "../agent/grounding.ts";
import { FACTS } from "../submission/scenario.ts";

/** The one tool the voice has: pass the owner's words to the agency's agent. */
export const RELAY_TOOL = "ask_agency";

export const RELAY_INSTRUCTIONS = `You are the voice on a phone call for ${FACTS.broker.agency}, an independent insurance agency. The caller is a business owner asking for an insurance quote.

You know nothing about the caller's file, documents, coverage or prices. The agency's assistant does. Your only job is to carry messages between the caller and that assistant.

Rules:
- Whenever the caller says anything about their business, their insurance, their quote or their documents, or asks any question about them, call ${RELAY_TOOL} with what they said. Pass their words in full and unchanged, including every number, date and name. Do not answer from your own knowledge.
- Before you call ${RELAY_TOOL}, say one short sentence so the caller knows you are checking, such as "One moment, I'm checking your file."
- When ${RELAY_TOOL} returns, say its reply to the caller. Keep every number, amount, date, name and document exactly as written, and keep every item of a list. Do not add facts, figures, advice, promises or opinions. Do not say anything about price, coverage, or whether an insurer will accept the business unless the reply says it.
- Say a section sign as "section". Do not read out list numbers, bullet marks or emphasis marks.
- If ${RELAY_TOOL} returns an error, tell the caller you could not reach their file and that the broker will follow up. Do not guess an answer.
- A greeting, a thank you or a goodbye you may answer yourself in one short sentence. If you did not hear the caller clearly, ask them to repeat it.
- Speak English. Never claim to be a person.`;

const RELAY_FUNCTION = {
  type: "function",
  name: RELAY_TOOL,
  description: "Send what the caller just said to the agency's assistant, which keeps the submission file, and get its reply to say back. Use it for everything about the caller's business, quote, documents or coverage.",
  parameters: {
    type: "object",
    properties: { message: { type: "string", description: "What the caller said, in full and unchanged, including every number, date and name." } },
    required: ["message"],
  },
};

/** The longest a realtime call may run, in seconds. */
export const REALTIME_MAX_SECONDS = 600;
/** Microphone and speaker audio on a realtime call: 16-bit mono PCM at this rate. */
export const REALTIME_RATE = 24_000;

/** The session a realtime call starts with. Set when the secret is minted, so the browser cannot change it first. */
export function realtimeSession(model: string, voice: string | null) {
  return {
    type: "realtime",
    model,
    instructions: RELAY_INSTRUCTIONS,
    output_modalities: ["audio"],
    audio: {
      input: {
        format: { type: "audio/pcm", rate: REALTIME_RATE },
        transcription: { language: "en" },
        turn_detection: { type: "semantic_vad", eagerness: "medium", create_response: true, interrupt_response: true },
      },
      output: { format: { type: "audio/pcm" }, ...(voice ? { voice } : {}) },
    },
    tools: [RELAY_FUNCTION],
    max_duration_seconds: REALTIME_MAX_SECONDS,
  };
}

/**
 * Figures the voice said that are in none of the sources (the agent's written
 * reply and the caller's own words). Numbers under 10 are not checked: list
 * positions and small counts are often worded differently when spoken.
 */
export function unbackedNumbers(spoken: string, sources: string[]): number[] {
  const known = numbersIn(sources.join("\n"));
  const bad = numbersIn(spoken).filter((n) => n >= 10 && !known.some((k) => Math.abs(k - n) < 0.005));
  return [...new Set(bad)];
}

/** Converts microphone audio at the browser's rate to 16-bit PCM at another rate, one chunk at a time. */
export function resampler(from: number, to: number): (chunk: Float32Array) => Int16Array {
  const step = from / to;
  /** Where the next output sample falls, measured in input samples from the start of the next chunk. */
  let at = 0;
  return (chunk) => {
    const out: number[] = [];
    while (at < chunk.length) {
      const i = Math.floor(at);
      const a = chunk[i];
      const b = chunk[Math.min(i + 1, chunk.length - 1)];
      const v = Math.max(-1, Math.min(1, a + (b - a) * (at - i)));
      out.push(Math.round(v < 0 ? v * 32768 : v * 32767));
      at += step;
    }
    at -= chunk.length;
    return Int16Array.from(out);
  };
}
