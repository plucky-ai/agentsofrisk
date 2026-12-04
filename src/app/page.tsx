import Link from "next/link";

import { LiveAgent } from "@/components/demo/LiveAgent";
import { SampleCall } from "@/components/SampleCall";
import { SiteFooter, SiteHeader } from "@/components/site";
import { StackSection } from "@/components/StackSection";
import { DEMO, GTM, HOME, LISTEN, type Criterion } from "@/content/home";

const SECTION = "pb-container scroll-mt-24 pt-24 sm:pt-36";

/** The home page: the live agent, how each technology is used, and the go-to-market case. */
export default function Home() {
  return (
    <>
      <SiteHeader />
      <main className="pb-24 sm:pb-36">
        {/* Hero */}
        <section className="pb-container pt-20 text-center sm:pt-36">
          <h1 className="pb-h1 rise mx-auto max-w-[20ch]">{HOME.headline}</h1>
          <p className="pb-lede rise rise-2 mx-auto mt-7 max-w-[36em]">{HOME.lede}</p>
          <div className="rise rise-3 mt-10 flex flex-wrap items-center justify-center gap-3 sm:mt-12">
            <a className="pb-button" href="#demo">
              Try the live agent
            </a>
            <a className="pb-button pb-button--secondary" href="#technology">
              What we used
            </a>
          </div>
        </section>

        {/* 1. The live agent */}
        <section id="demo" className={SECTION} aria-label="Live demo: one quote request, start to finish">
          <p className="pb-label">{DEMO.label}</p>
          <h2 className="pb-h2 mt-3 max-w-[20ch]">{DEMO.headline}</h2>
          <p className="pb-lede mt-5 max-w-[36em]">{DEMO.body}</p>
          <div className="mt-10 text-slate-900 sm:mt-12">
            <LiveAgent />
          </div>
          <div id="listen" className="mt-16 scroll-mt-24 sm:mt-20">
            <p className="pb-label">{LISTEN.label}</p>
            <h3 className="pb-h3 mt-3 max-w-[20ch]">{LISTEN.headline}</h3>
            <p className="pb-body mt-5 max-w-[38em]">{LISTEN.body}</p>
            <div className="mt-10 sm:mt-12">
              <SampleCall />
            </div>
          </div>
          <p className="pb-small mt-6 max-w-[52em]">{DEMO.note}</p>
        </section>

        {/* 2. How each technology is used */}
        <StackSection />

        {/* 3. Go to market, against the judging criteria */}
        <section id="go-to-market" className={SECTION}>
          <p className="pb-label">{GTM.label}</p>
          <h2 className="pb-h2 mt-3 max-w-[18ch]">{GTM.headline}</h2>
          <p className="pb-lede mt-5 max-w-[32em]">{GTM.lede}</p>
          <div className="mt-12 grid gap-5 sm:mt-16 md:grid-cols-2">
            {GTM.criteria.map((item: Criterion) => (
              <div key={item.label} className="pb-card p-7 sm:p-9">
                <p className="pb-label">{item.label}</p>
                <h3 className="pb-h3 mt-2">{item.title}</h3>
                <p className="pb-body mt-3">{item.body}</p>
                <ul className="pb-points" aria-label={item.label}>
                  {item.points.map((point) => (
                    <li key={point}>{point}</li>
                  ))}
                </ul>
                {item.link && (
                  <Link className="pb-link mt-6 self-start" href={item.link.href}>
                    {item.link.label} <span aria-hidden="true">→</span>
                  </Link>
                )}
              </div>
            ))}
          </div>
          <h3 className="pb-h3 mt-16 sm:mt-20">{GTM.rollout.title}</h3>
          <div className="pb-facts mt-8">
            {GTM.rollout.stages.map((stage) => (
              <div key={stage.title}>
                <h4 className="pb-h4">{stage.title}</h4>
                <p className="pb-small mt-2">{stage.body}</p>
              </div>
            ))}
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
