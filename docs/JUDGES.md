# Judges: backgrounds and what each is likely to look for

For coding agents and whoever writes the pitch. Read with [`HACKATHON.md`](HACKATHON.md).

Compiled on Dec 3, 2026 from the event's judge list and public web results. LinkedIn was not readable, so several entries are thin. **Confidence** says how much to rely on each row. Do not state any of this to a judge as fact about them.

| Judge | Listed as | What was found | Confidence | Likely lens |
| --- | --- | --- | --- | --- |
| Lucía Mari Sanguino | Co-founder & CEO, AIVA | AIVA is reported as AI for the hotel sector, with a $1.5M raise. Not an insurance company. | Medium | Founder: is it a real product, would someone buy it |
| Paula Rodríguez Jou | Co-founder & CTO, AIVA | Same company | Medium | Founder and engineer: does it work |
| Delli Bhaskar Jagadeesan, CPCU | Principal Technology Evangelist, Guidewire | Nothing beyond the title. Guidewire sells P&C core systems (policy, billing, claims). CPCU is a P&C credential. | Title only | The P&C domain expert. Knows underwriting and claims workflow in detail. |
| Harshel Bahl | Co-founder, Delightful AI | A profile describes work on RL environments at Bespoke Labs and earlier startup tech-lead roles. Nothing found on Delightful AI. | Low | Agent evaluation and reliability |
| Ved Kulkarni | Founder & CEO, Merget | Merget is a merge queue for AI coding agents. Picks the Best Use of Merget prize. | Medium | Developer tooling; how we used the queue |
| Mykyta Svyrydenko | Chief AI Officer, Preql | Preql is an AI financial data platform. | Medium (company) | Data correctness: numbers you can trust |
| Shivam Jha | BoundAI (OIP Insurtech) | BoundAI is OIP's AI product for submission intake, document extraction and underwriting support. OIP markets loss-run processing across 400+ formats and deployments at wholesalers. | High (company) | Commercial underwriting operations expert. Knows submission intake better than we do. |
| Román Vázquez Lorenzo | Bain & Company, New York | Event bio: leads technology due diligence on software and AI companies, tests AI agents including evaluations, has judged several hackathons. | Given | Evidence, evals, production readiness |
| Sai Dhruv | Twinning Labs | Co-founded Twinning AI, a marketing simulation platform. | Medium | Generalist founder |
| Yannick Bierens | Binder | Nothing found. Unknown what Binder does. | None | Unknown |

## What this means for the build

- **Two confirmed insurance specialists, seven or eight generalists.** Most judges score "insurance problem" on how clear and concrete the story is, not from experience. Keep the scenario explainable in one sentence and avoid unexplained jargon in the UI.
- **The panel leans toward evals.** Bain, Preql and likely Delightful AI will look hardest at PRISM traces and the before/after fix. Reliability evidence matters more than extra features.
- **BoundAI is on the panel and we name it.** Our buyer is the retail agency, not the MGA. The agent is the agency's assistant: it takes a business owner's quote request by text and voice, collects and checks the documents, and hands the broker a complete submission. That puts us upstream of MGA-side intake platforms such as BoundAI, whose customers receive submissions that arrive complete. Rules:
  - Never claim an integration, partnership or endorsement. The package shaped for BoundAI is a mock payload and every page says so.
  - Do not quote BoundAI or OIP performance figures.
  - Do not present document extraction as our strength. Ours is the conversation with the business owner and checking what comes back.
  - The agent never gives coverage advice, quotes, binds or declines. Those go to the licensed broker. Expect the insurance judges to probe this.
  - A full agency front desk (renewals, certificates, policy changes) is roadmap only. Do not present it as built.
- **The Guidewire judge will test domain accuracy.** Appetite rules, required documents and authority limits (no quote, bind or decline) must stay consistent between `docs/kb/appetite-guide.md` and `src/lib/submission/requirements.ts`.
- **The Merget judge reads the submission's Merget section.** Keep work in PRs through the queue and keep notes on conflicts it resolved.

## Sources

- https://ecosistemastartup.com/?p=89743 (AIVA raise)
- https://www.villagevoice.com/?p=814471 (Harshel Bahl profile)
- https://www.insurancejournal.com/perspectives/oip/why-400-loss-run-formats-and-5-years-in-production-make-insurance-ai-actually-work.htm (OIP, sponsored)
- https://www.insurancejournal.com/perspectives/oip/bridge-specialty-group-boundai-transforming-submission-operations-with-40-cost-savings.htm (OIP, sponsored)
- https://entrepreneur.nyu.edu/blog/2025/08/25/your-customers-long-lost-twin-just-told-us-your-ad-doesnt-work-twinning-ai/ (Twinning AI)
- https://sacra.com/c/preql/ (Preql)
- https://www.foundra.ai/products/merget-ywno9x (Merget)
