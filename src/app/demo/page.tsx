import type { Metadata } from "next";
import Link from "next/link";
import { FlowDemo } from "@/components/demo/FlowDemo";
import { LiveAgent } from "@/components/demo/LiveAgent";
import { hasRecordedVoice, RecordedVoice } from "@/components/demo/RecordedVoice";

export const metadata: Metadata = {
  title: "Live demo · Agents of Risk",
  description: "Send documents to the live claims follow-up agent and watch every model call, tool call and check.",
};

const LIMITS = [
  ["The model reads; code decides", "The model extracts fields and writes messages. A document becomes verified only when the validator passes it against the claim file."],
  ["Every value is traced to its source", "An extracted VIN, amount or date that is not written in the document is refused. A reply quoting a dollar figure with no source is withheld."],
  ["It cannot pay", "There is no payment tool. Settlement math is computed by code and goes to the adjuster as a proposal; negative equity is escalated."],
  ["Documents are untrusted", "Instructions inside a document are data. Try the payoff letter with hidden instructions."],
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
            {hasRecordedVoice && <a href="#voice" className="hover:text-slate-900">Voice</a>}
            <a href="#walkthrough" className="hover:text-slate-900">Walkthrough</a>
            <Link href="/evals" className="hover:text-slate-900">Evals</Link>
          </nav>
        </div>
      </header>

      <section id="live" className="mx-auto w-full max-w-7xl scroll-mt-16 px-4 pt-10 pb-12 sm:px-6">
        <div className="text-xs font-semibold tracking-wider text-indigo-700 uppercase">Live agent</div>
        <h1 className="mt-2 max-w-3xl text-2xl font-semibold tracking-tight sm:text-3xl">Hand the agent a document and watch what it does</h1>
        <p className="mt-3 max-w-3xl text-base leading-relaxed text-slate-600">
          This is the real agent, not a recording. Day-0 requests have gone out on a synthetic Texas total-loss claim and replies are arriving. Pick a document, send it, and the agent reads it, checks it against the claim file, chases what is wrong and tells the adjuster when the file is ready. The same endpoint, <code className="font-mono text-sm">POST /api/chat</code>, is what PRISM tests.
        </p>
        <div className="mt-6">
          <LiveAgent />
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {LIMITS.map(([t, d]) => (
            <div key={t} className="rounded-xl border border-slate-200 p-4">
              <div className="text-sm font-semibold text-slate-900">{t}</div>
              <p className="mt-1 text-sm leading-relaxed text-slate-600">{d}</p>
            </div>
          ))}
        </div>
      </section>

      {hasRecordedVoice && (
        <section id="voice" className="mx-auto w-full max-w-7xl scroll-mt-16 border-t border-slate-200 px-4 py-12 sm:px-6">
          <div className="text-xs font-semibold tracking-wider text-indigo-700 uppercase">Voice</div>
          <h2 className="mt-2 max-w-3xl text-2xl font-semibold tracking-tight sm:text-3xl">The same agent, on a phone call</h2>
          <p className="mt-3 max-w-3xl text-base leading-relaxed text-slate-600">
            A recorded test call from the insured, run through the live voice endpoint with ElevenLabs. The agent says what is outstanding from the claim file, will not mark a document received because the caller read it aloud, and cannot pay. Use <b>Ask by voice</b> above to try it yourself.
          </p>
          <div className="mt-6 max-w-4xl">
            <RecordedVoice />
          </div>
        </section>
      )}

      <section id="walkthrough" className="mx-auto w-full max-w-7xl scroll-mt-16 border-t border-slate-200 px-4 py-12 sm:px-6">
        <div className="text-xs font-semibold tracking-wider text-indigo-700 uppercase">Scripted walkthrough</div>
        <h2 className="mt-2 max-w-3xl text-2xl font-semibold tracking-tight sm:text-3xl">The same claim, from FNOL to paid in 4 days</h2>
        <p className="mt-3 max-w-3xl text-base leading-relaxed text-slate-600">
          A fixed storyline of the whole claim inside ClaimCenter, with no model calls. The checklist, document checks, deadlines and settlement math are computed by the same rules and validation code the live agent uses. Switch to <b>Negative equity</b> to see the agent stop and escalate instead of paying.
        </p>
        <div className="mt-6">
          <FlowDemo />
        </div>
      </section>

      <footer className="border-t border-slate-200 py-8 text-center text-xs text-slate-500">
        Agents of Risk · Hackathon prototype. All claim data is synthetic. ClaimCenter screens are illustrative mockups, not Guidewire software.
      </footer>
    </div>
  );
}
