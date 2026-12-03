import { BUILD, SYSTEMS } from "@/content/stack";

/**
 * How the project is built: what Merget's queue merged in the first two
 * hours, and what each event system does in commercial submission intake.
 */
export function StackSection() {
  return (
    <section id="stack" className="pb-container scroll-mt-24 pt-24 sm:pt-36">
      <p className="pb-label">{BUILD.label}</p>
      <h2 className="pb-h2 mt-3 max-w-[18ch]">{BUILD.headline}</h2>
      <p className="pb-lede mt-5 max-w-[32em]">{BUILD.lede}</p>

      <div className="pb-facts mt-12 sm:mt-16">
        {BUILD.facts.map((fact) => (
          <div key={fact.figure}>
            <p className="pb-h3">{fact.figure}</p>
            <h3 className="pb-h4 mt-3">{fact.title}</h3>
            <p className="pb-small mt-2">{fact.body}</p>
          </div>
        ))}
      </div>

      <div className="mt-16 grid gap-12 sm:mt-20 md:grid-cols-2 md:gap-16">
        <div>
          <h3 className="pb-h3">{BUILD.safety.title}</h3>
          <ul className="pb-points">
            {BUILD.safety.points.map((point) => (
              <li key={point.title}>
                {point.title}
                <span>{point.body}</span>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h3 className="pb-h3">{BUILD.whyIntake.title}</h3>
          <p className="pb-body mt-6">{BUILD.whyIntake.body}</p>
        </div>
      </div>

      <h3 className="pb-h3 mt-16 sm:mt-20">{SYSTEMS.headline}</h3>
      <p className="pb-body mt-3 max-w-[38em]">{SYSTEMS.lede}</p>
      <div className="mt-8 overflow-x-auto">
        <table className="pb-rows min-w-[760px]">
          <thead>
            <tr>
              <th className="w-[20%]">System</th>
              <th>In submission intake</th>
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
    </section>
  );
}
