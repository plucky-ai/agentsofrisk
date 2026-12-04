import type { Metadata } from "next";

import { SeedRunner } from "@/components/SeedRunner";
import { SiteFooter, SiteHeader } from "@/components/site";

export const metadata: Metadata = {
  title: "Seed test conversations",
  description: "Run synthetic quote-intake conversations through the live agent and trace each turn to PRISM.",
  robots: { index: false },
};

export default function SeedPage() {
  return (
    <>
      <SiteHeader />
      <main className="pb-container pt-20 pb-24 sm:pt-28 sm:pb-36">
        <p className="pb-label rise">Test data</p>
        <h1 className="pb-h2 rise mt-3 max-w-[20ch]">Run the test conversations through the live agent.</h1>
        <p className="pb-lede rise rise-2 mt-5 max-w-[34em]">
          Synthetic conversations with the same fictional restaurant owner: clean files, bad documents, questions the assistant must not answer, appetite edge cases and attempts to misuse it. Each turn runs on the real agent, on a cheap model,
          and is sent to PRISM as one trace with the expected behaviour attached.
        </p>
        <div className="rise rise-3 mt-10">
          <SeedRunner />
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
