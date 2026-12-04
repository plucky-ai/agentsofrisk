import { MERGET, SYSTEMS } from "@/content/stack";

/**
 * How each event technology is used in submission intake and whether it runs
 * today, then what Merget's queue merged in the first two hours.
 */
export function StackSection() {
  return (
    <section id="technology" className="pb-container scroll-mt-24 pt-24 sm:pt-36">
      <p className="pb-label">{SYSTEMS.label}</p>
      <h2 className="pb-h2 mt-3 max-w-[18ch]">{SYSTEMS.headline}</h2>
      <p className="pb-lede mt-5 max-w-[32em]">{SYSTEMS.lede}</p>

      <div className="mt-12 overflow-x-auto sm:mt-16">
        <table className="pb-rows min-w-[760px]">
          <thead>
            <tr>
              <th className="w-[20%]">Technology</th>
              <th>What it does here</th>
              <th className="w-[28%]">Today</th>
            </tr>
          </thead>
          <tbody>
            {SYSTEMS.rows.map((row) => (
              <tr key={row.name}>
                <td>
                  {row.name}
                  <span className="mt-1 block text-[14px] font-normal text-[var(--ink-3)]">{row.kind}</span>
                </td>
                <td>{row.intake}</td>
                <td>
                  <span className={row.status === "In use" ? "font-semibold text-[var(--ink)]" : "font-medium text-[var(--ink)]"}>
                    {row.status === "In use" && <span aria-hidden className="mr-2 inline-block size-1.5 rounded-full bg-[var(--mark)] align-middle" />}
                    {row.status}
                  </span>
                  <span className="mt-1 block text-[15px]">{row.detail}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h3 className="pb-h3 mt-16 sm:mt-20">{MERGET.title}</h3>
      <p className="pb-body mt-3 max-w-[38em]">{MERGET.body}</p>
      <div className="pb-facts mt-8">
        {MERGET.facts.map((fact) => (
          <div key={fact.figure}>
            <p className="pb-h3">{fact.figure}</p>
            <h4 className="pb-h4 mt-3">{fact.title}</h4>
            <p className="pb-small mt-2">{fact.body}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
