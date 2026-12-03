"use client";

import { useEffect, useState, type ReactNode } from "react";

/** How far down the page the bar appears: once the in-page header has scrolled away. */
const SHOW_AFTER_PX = 72;

/** A fixed bar that stays off-screen at the top of the page and slides down on scroll. */
export function PopDownBar({ children }: { children: ReactNode }) {
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const update = () => setShown(window.scrollY > SHOW_AFTER_PX);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);

  return (
    <div
      inert={!shown}
      className={`fixed inset-x-0 top-0 z-50 border-b border-[var(--rule)] bg-white transition-transform duration-300 ease-out motion-reduce:transition-none ${
        shown ? "translate-y-0" : "-translate-y-full"
      }`}
    >
      {children}
    </div>
  );
}
