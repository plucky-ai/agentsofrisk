import Link from "next/link";

import { CloseArt, FeatureArt } from "@/components/feature-art";
import { RoiCalculator } from "@/components/RoiCalculator";
import { SampleCall } from "@/components/SampleCall";
import { SiteFooter, SiteHeader } from "@/components/site";
import { StackSection } from "@/components/StackSection";
import { BUYERS, CLOSE, DEMO, FEATURES, HOME, LISTEN, OPEN_QUESTIONS, PROBLEM, PRODUCTION, ROI, STEPS_HEADLINE, STEPS_LEDE, TRUST, VALUE } from "@/content/home";

/** A section's opening: a quiet label, the headline, then one line under it. */
function Intro({ label, headline, lede, measure = "20ch" }: { label?: string; headline: string; lede?: string; measure?: string }) {
  return (
    <>
      {label && <p className="pb-label">{label}</p>}
      <h2 className="pb-h2 mt-3" style={{ maxWidth: measure }}>
        {headline}
      </h2>
      {lede && <p className="pb-lede mt-5 max-w-[32em]">{lede}</p>}
    </>
  );
}

const SECTION = "pb-container scroll-mt-24 pt-24 sm:pt-36";

/** The home page: text and voice follow-up on incomplete submissions, and the case for it. */
export default function Home() {
  return (
    <>
      <SiteHeader />
      <main>
        {/* Hero */}
        <section className="pb-container pt-20 text-center sm:pt-36">
          <p className="pb-label rise">{HOME.audience}</p>
          <h1 className="pb-h1 rise mx-auto mt-4 max-w-[17ch]">{HOME.headline}</h1>
          <p className="pb-lede rise rise-2 mx-auto mt-7 max-w-[36em]">{HOME.lede}</p>
          <div className="rise rise-3 mt-10 flex flex-col items-center sm:mt-12">
            <div className="flex flex-wrap items-center justify-center gap-3">
              <Link className="pb-button" href="/demo">
                Try the live agent
              </Link>
            </div>
            <a className="pb-link mt-7 inline-block" href="#how">
              See how it works <span aria-hidden="true">↓</span>
            </a>
          </div>
        </section>

        {/* The live agent: one submission, on its own page */}
        <section id="demo" className="pb-container rise rise-4 mt-16 scroll-mt-20 sm:mt-24" aria-label="Demo: one submission, start to finish">
          <div className="pb-card grid items-center gap-10 p-7 sm:p-12 md:grid-cols-2 md:gap-16">
            <div>
              <p className="pb-label">{DEMO.label}</p>
              <h2 className="pb-h3 mt-2">{DEMO.headline}</h2>
              <p className="pb-body mt-3">{DEMO.body}</p>
              <Link className="pb-button mt-7 inline-block" href="/demo">
                {DEMO.button}
              </Link>
            </div>
            <dl className="text-[15px]">
              {DEMO.facts.map((fact) => (
                <div key={fact.k} className="flex justify-between gap-6 border-t border-[var(--rule-2)] py-3">
                  <dt className="text-[var(--ink-3)]">{fact.k}</dt>
                  <dd className="text-right font-medium text-[var(--ink)] tabular-nums">{fact.v}</dd>
                </div>
              ))}
            </dl>
          </div>
          <p className="pb-small mx-auto mt-5 max-w-[44em] text-center">{HOME.demoNote}</p>
        </section>

        {/* A test call with the live agent, read aloud */}
        <section id="listen" className="pb-container scroll-mt-24 pt-24 text-center sm:pt-36">
          <p className="pb-label">{LISTEN.label}</p>
          <h2 className="pb-h2 mx-auto mt-3 max-w-[20ch]">{LISTEN.headline}</h2>
          <p className="pb-body mx-auto mt-5 max-w-[38em]">{LISTEN.body}</p>
          <div className="mt-12 sm:mt-16">
            <SampleCall />
          </div>
        </section>

        {/* Why the waiting is the problem */}
        <section id="problem" className="pb-container scroll-mt-24 pt-24 text-center sm:pt-36">
          <p className="pb-label">{PROBLEM.label}</p>
          <h2 className="pb-h2 mx-auto mt-3 max-w-[20ch]">{PROBLEM.headline}</h2>
          <p className="pb-body mx-auto mt-5 max-w-[38em]">{PROBLEM.body}</p>
          <div className="pb-facts mt-14 sm:mt-20">
            {PROBLEM.facts.map((fact) => (
              <div key={fact.title}>
                <h3 className="pb-h4">{fact.title}</h3>
                <p className="pb-small mt-2">{fact.body}</p>
              </div>
            ))}
          </div>
          <p className="pb-small mx-auto mt-12 max-w-[44em]">{PROBLEM.whyHere}</p>
        </section>

        {/* The three things the agent does */}
        <section id="how" className={SECTION}>
          <Intro headline={STEPS_HEADLINE} lede={STEPS_LEDE} measure="18ch" />
          <div className="mt-12 grid gap-5 sm:mt-16 lg:grid-cols-3">
            {FEATURES.map((item) => (
              <div key={item.label} className="pb-card pb-card--step">
                <FeatureArt kind={item.art} alt={item.alt} />
                <div className="p-7 sm:p-9 lg:p-8">
                  <p className="pb-label">{item.label}</p>
                  <h3 className="pb-h3 mt-2">{item.title}</h3>
                  <p className="pb-body mt-3">{item.body}</p>
                  <ul className="pb-points" aria-label={`${item.label}: how it works`}>
                    {item.points.map((point) => (
                      <li key={point}>{point}</li>
                    ))}
                  </ul>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Guardrails */}
        <section id="trust" className={SECTION}>
          <div className="grid items-center gap-10 md:grid-cols-2 md:gap-16">
            <FeatureArt kind="trust" className="rounded-[28px]" alt={TRUST.alt} />
            <div>
              <Intro label={TRUST.label} headline={TRUST.headline} measure="16ch" />
              <p className="pb-body mt-5">{TRUST.body}</p>
              <ul className="pb-points">
                {TRUST.points.map((point) => (
                  <li key={point.title}>
                    {point.title}
                    <span>{point.body}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* Who buys it */}
        <section id="buyers" className={SECTION}>
          <Intro label={BUYERS.label} headline={BUYERS.headline} lede={BUYERS.lede} measure="19ch" />
          <div className="mt-12 grid gap-5 sm:mt-16 lg:grid-cols-3">
            {BUYERS.cards.map((card) => (
              <div key={card.label} className="pb-card p-7 sm:p-9 lg:p-8">
                <p className="pb-label">{card.label}</p>
                <h3 className="pb-h3 mt-2">{card.title}</h3>
                <ul className="pb-points">
                  {card.points.map((point) => (
                    <li key={point}>{point}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <div className="mt-16 overflow-x-auto sm:mt-20">
            <table className="pb-rows min-w-[820px]">
              <thead>
                <tr>
                  <th>In the room</th>
                  <th>Who</th>
                  <th>What they measure</th>
                  <th>What they need to hear</th>
                </tr>
              </thead>
              <tbody>
                {BUYERS.roles.map((row) => (
                  <tr key={row.role}>
                    <td>{row.role}</td>
                    <td>{row.who}</td>
                    <td>{row.measures}</td>
                    <td className="!text-[var(--ink)]">{row.hears}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Why it wins against what agencies use today */}
        <section id="value" className={SECTION}>
          <Intro label={VALUE.label} headline={VALUE.headline} lede={VALUE.lede} measure="22ch" />
          <div className="pb-facts mt-12 sm:mt-16">
            {VALUE.outcomes.map((outcome) => (
              <div key={outcome.title}>
                <h3 className="pb-h4">{outcome.title}</h3>
                <p className="pb-small mt-2">{outcome.body}</p>
              </div>
            ))}
          </div>
          <div className="mt-16 overflow-x-auto sm:mt-20">
            <table className="pb-rows min-w-[620px]">
              <thead>
                <tr>
                  <th className="w-[36%]">What agencies use today</th>
                  <th>Where it stops</th>
                </tr>
              </thead>
              <tbody>
                {VALUE.alternatives.map((row) => (
                  <tr key={row.name}>
                    <td>{row.name}</td>
                    <td>{row.gap}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="pb-small mt-8 max-w-[52em]">{VALUE.boundai}</p>
        </section>

        {/* Return */}
        <section id="roi" className={SECTION}>
          <Intro label={ROI.label} headline={ROI.headline} lede={ROI.lede} measure="16ch" />
          <div className="mt-12 sm:mt-16">
            <RoiCalculator />
          </div>
        </section>

        {/* Path to production */}
        <section id="production" className={SECTION}>
          <Intro label={PRODUCTION.label} headline={PRODUCTION.headline} lede={PRODUCTION.lede} measure="18ch" />
          <ol className="mt-12 grid gap-5 sm:mt-16 lg:grid-cols-3">
            {PRODUCTION.stages.map((stage) => (
              <li key={stage.title} className="pb-card p-7 sm:p-9 lg:p-8">
                <p className="pb-label">{stage.label}</p>
                <h3 className="pb-h3 mt-2">{stage.title}</h3>
                <p className="pb-body mt-3">{stage.body}</p>
              </li>
            ))}
          </ol>
          <div className="mt-16 grid gap-12 sm:mt-20 md:grid-cols-2 md:gap-16">
            <div>
              <h3 className="pb-h3">Why now.</h3>
              <ul className="pb-points">
                {PRODUCTION.whyNow.map((reason) => (
                  <li key={reason}>{reason}</li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="pb-h3">What production takes.</h3>
              <ul className="pb-points">
                {PRODUCTION.needs.map((need) => (
                  <li key={need.name}>
                    {need.name}
                    <span>{need.detail}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* How it is built, and what each event system does */}
        <StackSection />

        {/* What is still unproven */}
        <section id="open-questions" className={SECTION}>
          <Intro label={OPEN_QUESTIONS.label} headline={OPEN_QUESTIONS.headline} lede={OPEN_QUESTIONS.lede} />
          <div className="mt-12 grid gap-x-16 sm:mt-16 md:grid-cols-2">
            {OPEN_QUESTIONS.items.map((item) => (
              <div key={item.title} className="border-t border-[var(--rule-2)] py-6">
                <h3 className="pb-h4">{item.title}</h3>
                <p className="pb-small mt-2">{item.body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Close */}
        <section className="pb-container py-24 sm:py-36">
          <div className="pb-dark">
            <CloseArt />
            <div className="relative px-5 pt-16 pb-52 text-center sm:px-12 sm:pt-24 sm:pb-72">
              <h2 className="pb-h2 mx-auto max-w-[16ch]">{CLOSE.headline}</h2>
              <p className="pb-lede mx-auto mt-5 max-w-[30em] !text-white/80">{CLOSE.lede}</p>
              <div className="mt-9 flex flex-wrap justify-center gap-3">
                <Link className="pb-button pb-button--light" href="/demo">
                  Try the live agent
                </Link>
                <Link className="pb-button pb-button--ghost" href="/evals">
                  See the test results
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
