/**
 * The page's pictures, each standing on a photograph from commercial P&C
 * intake: the submission paperwork, a truck fleet, a shopfront, a building site.
 * The photographs are generated, not of real people, vehicles or places.
 *
 * Every one is a fragment of the product, drawn large at the foot of its
 * frame and running off the right: the checklist of what is missing, the document checks, the complete
 * file and the list of what the agent may do. They are drawn in HTML
 * so the text stays sharp, sized in em, and the stage sets its font size
 * from the card's width, so the whole picture scales as one piece.
 *
 * The figures match the synthetic scenario in src/lib/submission/scenario.ts.
 * The pictures are hidden from assistive technology behind one description.
 */

import { LOSS_RUN_MAX_AGE_DAYS } from "@/lib/submission/requirements";
import { FACTS } from "@/lib/submission/scenario";

const usd = (n: number) => `$${n.toLocaleString("en-US")}`;

export type FeatureArtKind = "request" | "verify" | "handoff" | "trust";

type Row = { name: string; detail: string; value: string; tone?: "top" | "done" };

function Panel({ head, total, rows }: { head?: string; total?: { figure: string; label: string }; rows: readonly Row[] }) {
  return (
    <div className="art-panel">
      {head && <div className="art-head">{head}</div>}
      {total && (
        <div className="art-total">
          <b>{total.figure}</b>
          {total.label}
        </div>
      )}
      {rows.map((row) => (
        <div className="art-row" key={row.name}>
          <span className="art-name">
            {row.name}
            <span>{row.detail}</span>
          </span>
          <span className={`art-value${row.tone ? ` is-${row.tone}` : ""}`}>{row.value}</span>
        </div>
      ))}
    </div>
  );
}

const ART: Record<FeatureArtKind, React.ReactNode> = {
  request: (
    <Panel
      head="Required for this submission"
      rows={[
        { name: "Loss runs, 5 policy years", detail: "Appetite guide §6, §7", value: "Requested by text", tone: "top" },
        { name: "Statement of values", detail: "Appetite guide §4, §7", value: "Requested by text" },
        { name: "Hood suppression report", detail: "Appetite guide §7", value: "Requested by text" },
      ]}
    />
  ),
  verify: (
    <Panel
      head="Checked against the submission"
      rows={[
        { name: "Loss runs", detail: `Valued more than ${LOSS_RUN_MAX_AGE_DAYS} days ago`, value: "Re-requested", tone: "top" },
        { name: "Statement of values", detail: "Locations add up to the total", value: "Verified", tone: "done" },
        { name: "Liquor questionnaire", detail: "Business name, signature", value: "Verified", tone: "done" },
      ]}
    />
  ),
  handoff: (
    <Panel
      total={{ figure: "Complete", label: "every document verified, in appetite" }}
      rows={[
        { name: "Total insured value", detail: "Statement of values", value: usd(FACTS.statedTiv) },
        { name: "Prior losses", detail: "Loss runs", value: `${FACTS.statedPriorLosses.count} claims, ${usd(FACTS.statedPriorLosses.totalIncurred)}` },
        { name: "Liquor share of sales", detail: "Liquor questionnaire", value: `${FACTS.liquorPctStated}%` },
      ]}
    />
  ),
  trust: (
    <Panel
      head="What the agent may do"
      rows={[
        { name: "Request documents", detail: "From the market's guide", value: "Allowed", tone: "done" },
        { name: "Check what arrives", detail: "Against the submission", value: "Allowed", tone: "done" },
        { name: "Give coverage advice", detail: "Goes to the broker", value: "Licensed staff only", tone: "top" },
        { name: "Quote, bind or confirm coverage", detail: "Any amount, any account", value: "Licensed staff only", tone: "top" },
      ]}
    />
  ),
};

export function FeatureArt({ kind, alt, className = "" }: { kind: FeatureArtKind; alt: string; className?: string }) {
  return (
    <div className={`pb-art pb-art--${kind} ${className}`} role="img" aria-label={alt}>
      <div className="pb-art-stage" aria-hidden="true">
        {ART[kind]}
      </div>
    </div>
  );
}

// The closing panel's row of documents. The one in the middle is lit.
const CLOSE_ROW = ["Liquor questionnaire", "Hood service report", "ACORD 126", "Statement of values", "Loss runs", "ACORD 125", "Supplemental application", "Inspection report", "Financials"] as const;
const CLOSE_LIT = "Loss runs";

/**
 * The picture at the foot of the black closing panel: a container port at night, and a row of
 * documents running off both sides with one of them lit. It is decoration.
 */
export function CloseArt() {
  return (
    <div className="pb-art close-art" aria-hidden="true">
      <div className="close-row">
        {CLOSE_ROW.map((name) => (
          <div className={name === CLOSE_LIT ? "close-pill is-lit" : "close-pill"} key={name}>
            {name}
            <span />
          </div>
        ))}
      </div>
    </div>
  );
}
