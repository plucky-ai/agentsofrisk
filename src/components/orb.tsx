import { useId } from "react";

/** The Chaser mark: a flat, soft colour orb. Same drawing as src/app/icon.svg. */
export function Orb({ className }: { className?: string }) {
  const id = useId();
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={className}>
      <defs>
        <clipPath id={`${id}-a`}><circle cx="16" cy="16" r="15"/></clipPath>
        <filter id={`${id}-b`} x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3.2"/></filter>
        <filter id={`${id}-c`} x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="1.7"/></filter>
      </defs>
      <g clipPath={`url(#${id}-a)`}>
        <rect width="32" height="32" fill="#ff7a45"/>
        <g filter={`url(#${id}-b)`}>
          <circle cx="26" cy="25" r="11" fill="#6d4cff"/>
          <circle cx="4" cy="27" r="9" fill="#ff3d8b"/>
          <circle cx="27" cy="4" r="8" fill="#ffb054"/>
        </g>
        <g filter={`url(#${id}-c)`} fill="none" strokeLinecap="round">
          <path d="M-2 13C6 5 14 20 21 13S31 8 35 14" stroke="#ffe3c2" strokeWidth="4.5" opacity=".85"/>
          <path d="M2 30C8 20 15 27 21 21S29 17 34 22" stroke="#c9b8ff" strokeWidth="3" opacity=".7"/>
        </g>
      </g>
    </svg>
  );
}
