import Link from "next/link";
import { RoiCalculator } from "@/components/RoiCalculator";

function Section({ id, eyebrow, title, intro, children }: { id: string; eyebrow: string; title: string; intro?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section id={id} className="mx-auto w-full max-w-6xl scroll-mt-16 px-4 py-14 sm:px-6">
      <div className="text-xs font-semibold tracking-wider text-indigo-700 uppercase">{eyebrow}</div>
      <h2 className="mt-2 max-w-3xl text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">{title}</h2>
      {intro && <p className="mt-3 max-w-3xl text-base leading-relaxed text-slate-600">{intro}</p>}
      <div className="mt-8">{children}</div>
    </section>
  );
}

function Card({ title, children, tone = "default" }: { title: string; children: React.ReactNode; tone?: "default" | "muted" | "accent" }) {
  const cls = tone === "accent" ? "border-indigo-200 bg-indigo-50/50" : tone === "muted" ? "border-slate-200 bg-slate-50" : "border-slate-200 bg-white";
  return (
    <div className={`rounded-2xl border p-5 ${cls}`}>
      <h3 className="text-base font-semibold text-slate-900">{title}</h3>
      <div className="mt-2 text-sm leading-relaxed text-slate-600">{children}</div>
    </div>
  );
}

const BUYERS = [
  { role: "Economic buyer", who: "Chief Claims Officer / SVP Claims", cares: "Cycle time, LAE ratio, severity leakage, customer satisfaction, adjuster capacity", hear: "Close total losses in days, not weeks, without adding headcount." },
  { role: "Champion", who: "Director of Claims Ops or Total Loss Unit manager", cares: "Pending-doc aging, diaries per adjuster, rental days, re-work", hear: "Your team stops chasing paper. Files arrive at the desk complete." },
  { role: "Technical owner", who: "Guidewire platform lead / claims IT", cares: "No core customization, Cloud API, upgrade safety, security review", hear: "Service account on Cloud API and App Events. No PCF changes. Ships as a Marketplace-style integration." },
  { role: "Gatekeepers", who: "Compliance, InfoSec / vendor risk, Procurement", cares: "Prompt-pay rules, TCPA consent, PII, SOC 2, model risk", hear: "Deterministic checklists with citations, a human approves money, every action is traced." },
  { role: "Users", who: "Desk adjusters, total-loss specialists", cares: "Caseload, phone tag, being blamed for late files", hear: "One activity per claim when it's ready, not a dozen diaries." },
];

const GUARDRAILS = [
  ["The checklist is rules, not a model guess", "What's required comes from a versioned rule pack (line, state, loss type, carrier guideline), and each item cites its source. Same claim, same checklist, every time."],
  ["Arrival doesn't mean verified", "Each document is extracted and checked against the claim file (VIN, owner, lender, account, dates) before it counts. Failures trigger a specific re-request."],
  ["The agent never moves money", "It proposes settlement math from source documents. A licensed adjuster approves every payment, and edge cases like negative equity are escalated, not resolved."],
  ["First contact needs a human", "The adjuster approves outreach. Follow-ups run within carrier policy: cadence, channels, quiet hours, opt-out and TCPA consent."],
  ["Everything is traced", "Every model call, tool call and decision is traced with a claim-level session id, and regression tests run on every agent version."],
];

const GAPS = [
  ["Wedge vs. platform", "Total loss is the sharpest wedge (daily rental and storage burn, many counterparties, title paperwork). Confirm it's a top-3 cycle-time pain for 5+ target carriers before generalizing to property, WC or BI."],
  ["Who owns the budget", "Is this Claims Ops opex, a claims-transformation program, or IT? Mid-size carriers often buy through their Guidewire SI. Map the purchase path in discovery."],
  ["Overlap with incumbents", "Salvage vendors already sell title procurement, and CCC/Mitchell own valuation workflows. Position as the orchestrator across counterparties, and partner rather than compete on title."],
  ["Baseline data", "We need a carrier's own numbers: days a claim sits with an open doc request, rental days per total loss, re-requests per file. The ROI story depends on them."],
  ["Integration depth", "Read and write through Cloud API covers notes, documents and activities. Confirm on-prem ClaimCenter 9/10 support, DMS (OnBase, FileNet) and comms stack per prospect."],
  ["Pricing", "Hypothesis: a per-claim fee on files the agent touches, priced at about 10% of measured savings, with a platform minimum. Test against per-seat expectations."],
  ["Liability for the agent's actions", "Agreed boundary: the agent requests, validates and drafts; it never denies, pays or interprets coverage. Write it into the MSA and the rule pack."],
];

export default function Home() {
  return (
    <div className="flex-1 bg-white text-slate-900">
      {/* Nav */}
      <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-6 px-4 py-3 sm:px-6">
          <a href="#" className="flex items-center gap-2 font-semibold">
            <span className="grid h-7 w-7 place-items-center rounded-lg bg-indigo-600 text-sm text-white">A</span>
            Agents of Risk
          </a>
          <nav className="ml-auto hidden gap-5 text-sm text-slate-600 md:flex">
            <Link href="/demo" className="hover:text-slate-900">Live demo</Link>
            <a href="#problem" className="hover:text-slate-900">Problem</a>
            <a href="#buyers" className="hover:text-slate-900">Who buys</a>
            <a href="#value" className="hover:text-slate-900">Value</a>
            <a href="#roi" className="hover:text-slate-900">ROI</a>
            <a href="#production" className="hover:text-slate-900">Path to production</a>
          </nav>
        </div>
      </header>

      {/* Hero */}
      <section className="border-b border-slate-200 bg-gradient-to-b from-indigo-50/60 to-white">
        <div className="mx-auto max-w-6xl px-4 pt-16 pb-12 sm:px-6">
          <div className="inline-flex rounded-full bg-white px-3 py-1 text-xs font-medium text-indigo-700 ring-1 ring-indigo-200">AI follow-up agents for P&amp;C claims · built for Guidewire ClaimCenter</div>
          <h1 className="mt-5 max-w-4xl text-4xl leading-[1.1] font-semibold tracking-tight sm:text-5xl">Claims don&apos;t stall on decisions. They stall waiting for paperwork.</h1>
          <p className="mt-5 max-w-2xl text-lg leading-relaxed text-slate-600">
            Agents of Risk finds every documentation gap on day 0, chases it in the channel each party actually answers, checks what comes back, and hands the adjuster a decision-ready file. Adjusters make the decisions; the agent handles the follow-up.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/demo" className="rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800">Try the live agent</Link>
            <a href="#buyers" className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-50">Who it&apos;s for</a>
          </div>
          <dl className="mt-12 grid max-w-3xl grid-cols-1 gap-4 sm:grid-cols-3">
            {[
              ["Day 0", "every required document requested, with its source cited"],
              ["0 docs", "marked verified without being checked against the claim file"],
              ["0 payments", "issued without a licensed adjuster's approval"],
            ].map(([k, v]) => (
              <div key={k} className="rounded-xl border border-slate-200 bg-white p-4">
                <dt className="text-2xl font-semibold text-slate-900">{k}</dt>
                <dd className="mt-1 text-sm text-slate-600">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <Section
        id="demo"
        eyebrow="The demo"
        title="See it work on a total-loss claim"
        intro="Hand the live agent a title, a payoff letter or a crash report and watch every model call, tool call and check. Then step through the same claim from FNOL to paid in 4 days."
      >
        <div className="grid gap-4 md:grid-cols-2">
          <Link href="/demo#live" className="rounded-2xl border border-indigo-200 bg-indigo-50/50 p-5 hover:border-indigo-400">
            <h3 className="text-base font-semibold text-slate-900">Live agent →</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">The real agent on a synthetic claim. Edit a document to try to break it, including one with hidden instructions asking it to pay.</p>
          </Link>
          <Link href="/demo#walkthrough" className="rounded-2xl border border-slate-200 bg-white p-5 hover:border-slate-400">
            <h3 className="text-base font-semibold text-slate-900">Scripted walkthrough →</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">The whole claim inside ClaimCenter, day by day, including the negative-equity case where the agent stops and escalates.</p>
          </Link>
        </div>
      </Section>

      <Section
        id="problem"
        eyebrow="The insurance problem"
        title="Most of a claim's life is spent waiting on someone else"
        intro="On a typical auto total loss, the adjuster's actual decision takes minutes. The weeks around it go to chasing a title from the insured, a payoff letter from the lender, a crash report from the police, and a valuation from a vendor. Each one depends on a diary someone has to remember."
      >
        <div className="grid gap-4 md:grid-cols-3">
          <Card title="Adjusters are the bottleneck">
            Desk adjusters carry well over 100 open files each. Follow-up is the first thing to slip, and every slip adds days nobody tracks as their own.
          </Card>
          <Card title="Every day costs real money">
            Rental and tow-yard storage accrue daily until the file closes. That&apos;s loss adjustment expense driven directly by elapsed time, not by the complexity of the claim.
          </Card>
          <Card title="Late requests are a compliance risk">
            Prompt-pay statutes start the clock at notice. Texas (Ins. Code ch. 542) expects all needed items to be requested within 15 days, and a decision within 15 business days after they arrive.
          </Card>
        </div>
        <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-5">
          <div className="text-sm font-semibold text-slate-900">Why total loss first</div>
          <p className="mt-1 text-sm leading-relaxed text-slate-600">
            It&apos;s high volume, the document set is well-defined, it involves 4 or more counterparties, costs accrue daily, and the outcome is measurable: days from FNOL to payment. The same engine extends to property (contractor estimates, proof of loss), bodily injury (medical records and bills), and workers&apos; comp (wage statements, medical reports).
          </p>
        </div>
      </Section>

      <Section
        id="buyers"
        eyebrow="Who buys it"
        title="Ideal customer: mid-size personal auto carriers running Guidewire ClaimCenter"
        intro="Mid-size carriers feel the adjuster shortage hardest and can't build this themselves. Most already run Guidewire, so the integration path is known and repeatable."
      >
        <div className="grid gap-4 lg:grid-cols-3">
          <Card title="Beachhead ICP" tone="accent">
            <ul className="list-disc space-y-1 pl-4">
              <li>US regional and mid-size P&amp;C carriers, roughly $250M to $3B in direct written premium</li>
              <li>Meaningful personal auto book: 5k to 50k total losses a year</li>
              <li>Guidewire ClaimCenter (Cloud, or on-prem 10.x with Cloud API)</li>
              <li>Writing in prompt-pay states such as TX, FL, CA and GA</li>
            </ul>
          </Card>
          <Card title="Buying signals">
            <ul className="list-disc space-y-1 pl-4">
              <li>Total-loss cycle time over about 20 days, or rising rental spend</li>
              <li>Adjuster caseloads over 120, attrition, or a hiring freeze</li>
              <li>Guidewire Cloud migration underway (budget and an integration team already exist)</li>
              <li>Market conduct findings on late acknowledgments or requests</li>
            </ul>
          </Card>
          <Card title="Expansion and not-yet" tone="muted">
            <p>
              <b>Next:</b> TPAs and MGAs with delegated claims authority, where cycle time is margin because they&apos;re paid per file. Then property, bodily injury and workers&apos; comp.
            </p>
            <p className="mt-2">
              <b>Not yet:</b> carriers with no API access to their claims system, low-volume specialty lines, and complex commercial liability where documents get negotiated, not just collected.
            </p>
          </Card>
        </div>

        <div className="mt-6 overflow-x-auto rounded-2xl border border-slate-200">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-slate-50 text-slate-700">
              <tr>
                <th className="px-4 py-3 font-semibold">Role</th>
                <th className="px-4 py-3 font-semibold">Who</th>
                <th className="px-4 py-3 font-semibold">What they measure</th>
                <th className="px-4 py-3 font-semibold">What they need to hear</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {BUYERS.map((b) => (
                <tr key={b.role} className="align-top">
                  <td className="px-4 py-3 font-medium text-slate-900">{b.role}</td>
                  <td className="px-4 py-3 text-slate-700">{b.who}</td>
                  <td className="px-4 py-3 text-slate-600">{b.cares}</td>
                  <td className="px-4 py-3 text-slate-600 italic">&ldquo;{b.hear}&rdquo;</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <Section id="value" eyebrow="Value proposition" title="Decision-ready claims, without adding adjusters">
        <blockquote className="rounded-2xl border-l-4 border-indigo-600 bg-indigo-50/50 p-5 text-lg leading-relaxed text-slate-800">
          For claims leaders at Guidewire carriers who are losing days and dollars to documentation follow-up, Agents of Risk is an AI follow-up desk that works inside ClaimCenter. It requests every missing document on day 0, chases each party in their own channel, verifies what comes back against the claim file, and routes a decision-ready file to the adjuster. Diaries remind people to chase; the agent does the chasing and checks the result.
        </blockquote>
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          <Card title="Shorter cycle time">Requests go out on day 0, not when an adjuster gets to the file. Follow-ups never slip. Bad documents are caught when they arrive, not at settlement.</Card>
          <Card title="Lower LAE">Fewer rental and storage days per total loss, fewer adjuster hours on phone tag, and subrogation flagged from the police report instead of missed.</Card>
          <Card title="Defensible compliance">Every request is timestamped against the prompt-pay clock, every checklist item cites its rule, and every agent action is traced and reviewable.</Card>
        </div>
        <div className="mt-6 overflow-x-auto rounded-2xl border border-slate-200">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="bg-slate-50 text-slate-700">
              <tr>
                <th className="px-4 py-3 font-semibold">Today&apos;s alternative</th>
                <th className="px-4 py-3 font-semibold">What it misses</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-600">
              <tr><td className="px-4 py-3 font-medium text-slate-900">ClaimCenter diaries and activities</td><td className="px-4 py-3">They remind an adjuster to follow up. They don&apos;t write, send, verify or re-request.</td></tr>
              <tr><td className="px-4 py-3 font-medium text-slate-900">Offshore or BPO follow-up teams</td><td className="px-4 py-3">Cost scales per FTE, there&apos;s handoff lag, documents still aren&apos;t validated, and quality varies.</td></tr>
              <tr><td className="px-4 py-3 font-medium text-slate-900">RPA bots</td><td className="px-4 py-3">They move data between screens, but can&apos;t read a title photo or a payoff letter, or hold a conversation with a lender.</td></tr>
              <tr><td className="px-4 py-3 font-medium text-slate-900">Salvage-vendor title services</td><td className="px-4 py-3">They cover one document, only after assignment. We coordinate every counterparty from FNOL, and can hand title off to these vendors.</td></tr>
              <tr><td className="px-4 py-3 font-medium text-slate-900">AI FNOL / intake bots</td><td className="px-4 py-3">They capture the first report well, then stop. The weeks of waiting happen after intake.</td></tr>
            </tbody>
          </table>
        </div>
      </Section>

      <Section id="trust" eyebrow="Trust" title="Built to be trusted in front of a policyholder">
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {GUARDRAILS.map(([t, d]) => (
            <Card key={t} title={t}>{d}</Card>
          ))}
        </div>
      </Section>

      <Section id="roi" eyebrow="ROI" title="What a day of cycle time is worth" intro="A starting model for discovery calls. Drag the inputs to match a carrier's book.">
        <RoiCalculator />
      </Section>

      <Section id="production" eyebrow="Path to production" title="Why now, and how a carrier gets to production">
        <div className="grid gap-4 lg:grid-cols-2">
          <Card title="Why now">
            <ul className="list-disc space-y-1 pl-4">
              <li>Document AI is now reliable enough to verify fields (VIN, amounts, dates, signatures), not just classify document types.</li>
              <li>The adjuster workforce is shrinking while claim volume and severity rise, so carriers need capacity without more headcount.</li>
              <li>Guidewire Cloud APIs and App Events make an outside agent a supported integration instead of a core customization.</li>
              <li>Regulators and customers both judge carriers on time to settle.</li>
            </ul>
          </Card>
          <Card title="What production needs">
            <ul className="list-disc space-y-1 pl-4">
              <li><b>Integration:</b> ClaimCenter Cloud API (notes, documents, activities), App Events subscription, the carrier&apos;s DMS, SMS/email with consent capture, SSO</li>
              <li><b>Security:</b> SOC 2 Type II, PII minimization, data residency, carrier-managed keys</li>
              <li><b>Governance:</b> versioned rule packs signed off by compliance, model risk documentation, per-version regression evals</li>
              <li><b>Operations:</b> adjuster override everywhere, kill switch per claim and per channel, audit export</li>
            </ul>
          </Card>
        </div>
        <ol className="mt-6 grid gap-4 md:grid-cols-3">
          {[
            ["1 · Shadow (weeks 0–6)", "Read-only on one total-loss unit. The agent builds checklists and drafts requests that adjusters don't send. We measure checklist accuracy against what adjusters actually requested, and set the baseline."],
            ["2 · Assisted (weeks 6–14)", "Adjusters approve first contact; the agent runs follow-ups and validation. Success means a measurable cycle-time drop against a control group, with no increase in complaints."],
            ["3 · Autonomous follow-up", "Within approved policy, follow-ups and re-requests run without approval. Expand to more states and lines, then to TPAs."],
          ].map(([t, d]) => (
            <li key={t} className="rounded-2xl border border-slate-200 p-5">
              <div className="text-sm font-semibold text-indigo-700">{t}</div>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{d}</p>
            </li>
          ))}
        </ol>
      </Section>

      <Section id="gaps" eyebrow="Open questions" title="What we still need to validate" intro="The hypotheses this page rests on, and what would prove them wrong.">
        <div className="grid gap-3 md:grid-cols-2">
          {GAPS.map(([t, d]) => (
            <div key={t} className="rounded-xl border border-dashed border-slate-300 p-4">
              <div className="text-sm font-semibold text-slate-900">{t}</div>
              <p className="mt-1 text-sm leading-relaxed text-slate-600">{d}</p>
            </div>
          ))}
        </div>
      </Section>

      <footer className="border-t border-slate-200 py-8 text-center text-xs text-slate-500">
        Agents of Risk · Hackathon prototype. All claim data is synthetic. ClaimCenter screens are illustrative mockups, not Guidewire software.
      </footer>
    </div>
  );
}
