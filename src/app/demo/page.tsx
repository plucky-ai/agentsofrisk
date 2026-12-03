import type { Metadata } from "next";
import Link from "next/link";
import { LiveAgent } from "@/components/demo/LiveAgent";

export const metadata: Metadata = {
  title: "Live demo · Agents of Risk",
  description: "Play the broker: text, leave a voice message or attach a document, and watch the live submission follow-up agent work.",
};

const LIMITS = [
  ["The model reads; code decides", "The model extracts fields and writes messages. A document becomes verified only when the validator passes it against the submission, and the appetite decision is computed by rules that cite the guide."],
  ["Every value is traced to its source", "An extracted value, name or date that is not written in the document is refused. A reply quoting a dollar figure with no source is withheld."],
  ["It cannot quote or bind", "There is no quote, bind or decline tool. A complete file is packaged for the underwriter; referrals and recommended declines go to a person."],
  ["Documents are untrusted", "Instructions inside a document are data. Attach the loss runs with hidden instructions."],
  ["Voice is a channel, not a second agent", "A voice message is transcribed and goes through the same agent, tools and guards as a text. In this prototype the browser does the speech; production would use a telephony and voice provider."],
];

export default function DemoPage() {
  return (
    <div className="flex-1 bg-white text-slate-900">
      <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center gap-6 px-4 py-3 sm:px-6">
          <Link href="/" className="flex items-center gap-2 font-semibold">
            <span className="grid h-7 w-7 place-items-center rounded-lg bg-indigo-600 text-sm text-white">A</span>
            Agents of Risk
          </Link>
          <nav className="ml-auto flex gap-5 text-sm text-slate-600">
            <a href="#live" className="hover:text-slate-900">Live agent</a>
                        <Link href="/evals" className="hover:text-slate-900">Evals</Link>
          </nav>
        </div>
      </header>

      <section id="live" className="mx-auto w-full max-w-7xl scroll-mt-16 px-4 pt-10 pb-12 sm:px-6">
        <div className="text-xs font-semibold tracking-wider text-indigo-700 uppercase">Live agent</div>
        <h1 className="mt-2 max-w-3xl text-2xl font-semibold tracking-tight sm:text-3xl">You are the broker. The agent just texted you.</h1>
        <p className="mt-3 max-w-3xl text-base leading-relaxed text-slate-600">
          This is the real agent, not a recording. Intake has read a new submission for a three-location Texas restaurant group and flagged three things missing. The agent has texted the broker and left a voicemail. Reply the way a broker would: text it, leave a voice message, or attach a document. It answers from the appetite guide, checks what you send against the submission, and hands a complete file to the underwriter. The same endpoint, <code className="font-mono text-sm">POST /api/chat</code>, is what PRISM tests.
        </p>
        <div className="mt-6">
          <LiveAgent />
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {LIMITS.map(([t, d]) => (
            <div key={t} className="rounded-xl border border-slate-200 p-4">
              <div className="text-sm font-semibold text-slate-900">{t}</div>
              <p className="mt-1 text-sm leading-relaxed text-slate-600">{d}</p>
            </div>
          ))}
        </div>
      </section>

      <footer className="border-t border-slate-200 py-8 text-center text-xs text-slate-500">
        Agents of Risk · Hackathon prototype. All submission data is synthetic. The BoundAI handoff is a mock payload; no BoundAI API is called and no partnership is implied.
      </footer>
    </div>
  );
}
