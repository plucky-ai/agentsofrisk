import Link from "next/link";

import { PopDownBar } from "@/components/pop-down-bar";

/** The wordmark, with one orange dot. */
export function Logo() {
  return (
    <span className="inline-flex items-start gap-[3px] text-[20px] leading-[1.2] font-semibold tracking-[-0.035em] text-[var(--ink)]">
      Chaser
      <span aria-hidden className="mt-1 size-1.5 shrink-0 rounded-full bg-[var(--mark)]" />
    </span>
  );
}

const LINKS = [
  { href: "/#technology", label: "Technology" },
  { href: "/#go-to-market", label: "Go to market" },
  { href: "/evals", label: "Test results" },
  { href: "/prism", label: "Live PRISM" },
] as const;

function HeaderNav({ label }: { label?: string }) {
  return (
    <nav aria-label={label} className="mx-auto flex h-14 max-w-[1120px] items-center justify-between gap-6 px-6">
      <Link href="/" aria-label="Chaser home">
        <Logo />
      </Link>
      <div className="flex items-center gap-7">
        {LINKS.map((link) => (
          <Link key={link.href} href={link.href} className="hidden text-[14px] font-medium text-[var(--ink-2)] transition-colors hover:text-[var(--ink)] md:block">
            {link.label}
          </Link>
        ))}
        <Link href="/#demo" className="rounded-full bg-[var(--ink)] px-4 py-1.5 text-[13px] font-medium whitespace-nowrap text-white transition-opacity hover:opacity-80">
          Try the live agent
        </Link>
      </div>
    </nav>
  );
}

/**
 * The header sits in the page at the top and scrolls away with it; a solid
 * copy then slides down from the top edge once the reader has scrolled.
 */
export function SiteHeader() {
  return (
    <header>
      <HeaderNav />
      <PopDownBar>
        <HeaderNav label="Pinned" />
      </PopDownBar>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="mx-auto max-w-[1120px] px-6 text-[13px] text-[var(--ink-3)]">
      <div className="flex flex-col gap-3 border-t border-[var(--rule)] py-8 sm:flex-row sm:items-start sm:justify-between">
        <p className="max-w-[52em]">
          Chaser is a hackathon prototype. All submission data is synthetic. The BoundAI handoff is a mock: no BoundAI API is called, and we are not affiliated with OIP Insurtech.
        </p>
        <div className="flex gap-5">
          <Link href="/#demo" className="hover:text-[var(--ink)]">
            Demo
          </Link>
          <Link href="/evals" className="hover:text-[var(--ink)]">
            Test results
          </Link>
          <Link href="/prism" className="hover:text-[var(--ink)]">
            Live PRISM
          </Link>
        </div>
      </div>
    </footer>
  );
}
