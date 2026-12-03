/**
 * The page's pictures, each standing on a photograph from commercial P&C
 * intake: the submission paperwork, a truck fleet, a shopfront, a building site.
 * The photographs are generated, not of real people, vehicles or places.
 *
 * Every one is a fragment of the product, drawn large at the foot of its
 * frame and running off the right: the day-0 checklist, the document checks, the proposed
 * settlement and the list of what the agent may do. They are drawn in HTML
 * so the text stays sharp, sized in em, and the stage sets its font size
 * from the card's width, so the whole picture scales as one piece.
 *
 * The figures match the synthetic scenario in src/lib/claims/scenario.ts.
 * The pictures are hidden from assistive technology behind one description.
 */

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
      head="Required on day 0"
      rows={[
        { name: "Certificate of title", detail: "Tex. Transp. Code §501.0925", value: "Requested by SMS", tone: "top" },
        { name: "Lien payoff letter", detail: "Carrier total-loss guideline §5", value: "Requested by email" },
        { name: "Crash report (CR-3)", detail: "Carrier auto guideline §4.2", value: "Records request" },
      ]}
    />
  ),
  verify: (
    <Panel
      head="Checked against the claim file"
      rows={[
        { name: "Certificate of title", detail: "Back side missing", value: "Re-requested", tone: "top" },
        { name: "Payoff letter", detail: "Lender, account, good-through", value: "Verified", tone: "done" },
        { name: "Valuation report", detail: "VIN matches the policy", value: "Verified", tone: "done" },
      ]}
    />
  ),
  handoff: (
    <Panel
      total={{ figure: "$24,350", label: "net settlement, proposed" }}
      rows={[
        { name: "Actual cash value", detail: "Valuation report", value: "$24,850.00" },
        { name: "Deductible", detail: "Policy", value: "−$500.00" },
        { name: "To the lender", detail: "Payoff letter", value: "$14,212.40" },
      ]}
    />
  ),
  trust: (
    <Panel
      head="What the agent may do"
      rows={[
        { name: "Request documents", detail: "After first contact is approved", value: "Allowed", tone: "done" },
        { name: "Draft the settlement", detail: "From source documents", value: "Proposes", tone: "done" },
        { name: "Issue payment", detail: "Any amount, any payee", value: "Adjuster only", tone: "top" },
        { name: "Interpret coverage", detail: "Or deny a claim", value: "Adjuster only", tone: "top" },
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
const CLOSE_ROW = ["Odometer statement", "Damage photos", "Power of attorney", "Payoff letter", "Certificate of title", "Crash report", "Valuation", "Proof of loss", "Medical records"] as const;
const CLOSE_LIT = "Certificate of title";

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
