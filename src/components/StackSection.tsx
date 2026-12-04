import { StackCarousel } from "@/components/StackCarousel";
import { SYSTEMS } from "@/content/stack";

/** What we used: a carousel with one slide per event technology. */
export function StackSection() {
  return (
    <section id="technology" className="pb-container scroll-mt-24 pt-24 sm:pt-36">
      <p className="pb-label">{SYSTEMS.label}</p>
      <h2 className="pb-h2 mt-3 max-w-[18ch]">{SYSTEMS.headline}</h2>
      <p className="pb-lede mt-5 max-w-[32em]">{SYSTEMS.lede}</p>
      <div className="mt-10 sm:mt-12">
        <StackCarousel />
      </div>
    </section>
  );
}
