import Image from "next/image";
import Link from "next/link";

import { LiveAgent } from "@/components/demo/LiveAgent";
import { SampleCall } from "@/components/SampleCall";
import { SiteFooter, SiteHeader } from "@/components/site";
import { StackSection } from "@/components/StackSection";
import { CASE, DEMO, HOME, LISTEN, type Criterion } from "@/content/home";

const SECTION = "pb-container scroll-mt-24 pt-24 sm:pt-36";

/** The home page: the live agent, one short answer to each judging criterion, and what we used. */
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
            <div className="mt-8 sm:mt-10">
              <SampleCall />
            </div>
          </div>
          <p className="pb-small mt-6 max-w-[52em]">{DEMO.note}</p>
        </section>

        {/* 2. The four judging criteria, one short answer each */}
        <section id="case" className={SECTION}>
          <p className="pb-label">{CASE.label}</p>
          <h2 className="pb-h2 mt-3 max-w-[18ch]">{CASE.headline}</h2>
          <div className="mt-10 grid gap-5 sm:mt-12 md:grid-cols-2">
            {CASE.criteria.map((item: Criterion) => (
              <div key={item.label} className="pb-card">
                <Image src={item.image} alt="" width={1600} height={900} sizes="(min-width: 768px) 536px, 100vw" className="aspect-[2/1] w-full object-cover" />
                <div className="flex grow flex-col p-7 sm:p-9">
                  <p className="pb-label">{item.label}</p>
                  <h3 className="pb-h3 mt-2">{item.title}</h3>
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
              </div>
            ))}
          </div>
        </section>

        {/* 3. What we used from the event technologies */}
        <StackSection />
      </main>
      <SiteFooter />
    </>
  );
}
