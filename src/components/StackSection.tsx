import { StackCarousel } from "@/components/StackCarousel";
import { MERGET, SYSTEMS } from "@/content/stack";

/**
 * What we used: a carousel with one slide per event technology, then what
 * Merget's queue merged in the first two hours.
 */
export function StackSection() {
  return (
    <section id="technology" className="pb-container scroll-mt-24 pt-24 sm:pt-36">
      <p className="pb-label">{SYSTEMS.label}</p>
      <h2 className="pb-h2 mt-3 max-w-[18ch]">{SYSTEMS.headline}</h2>
      <p className="pb-lede mt-5 max-w-[32em]">{SYSTEMS.lede}</p>

      <div className="mt-12 sm:mt-16">
        <StackCarousel />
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
