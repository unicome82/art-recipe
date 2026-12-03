// The logo's four-point sparkle, also spun alone as the loading mark.
const sparkle =
  'M771 429A92 92 0 0 0 864 517A92 92 0 0 0 771 608A92 92 0 0 0 680 517A92 92 0 0 0 771 429Z';

export default function Logo() {
  return (
    <svg className="brand-logo" viewBox="390 424 480 384" aria-hidden="true" focusable="false">
      <g fill="currentColor">
        <path d="M450 808A30 30 0 0 1 425 761L524 620A48 48 0 0 1 602 618L663 699A14 14 0 0 0 684 700L709 673A36 36 0 0 1 765 677L824 761A30 30 0 0 1 799 808Z" />
        <path stroke="currentColor" strokeWidth="8" strokeLinejoin="round" d={sparkle} />
      </g>
    </svg>
  );
}

// Every mark starts at the same point of the page-wide cycle (a multiple of the spin and the
// reduced-motion pulse), so a mark that replaces another keeps turning without a jump.
const cycle = 6000;

/** The loading mark; `screen` centers it in the viewport for the waits before the gallery shows. */
export function LoadingMark({ label, screen = false }: { label: string; screen?: boolean }) {
  return (
    <span className={screen ? 'loading-mark screen' : 'loading-mark'} role="status">
      <svg
        viewBox="672 425 196 188"
        preserveAspectRatio="none"
        role="img"
        aria-label={label}
        focusable="false"
        style={{ animationDelay: `-${Math.round(performance.now() % cycle)}ms` }}
      >
        <path
          fill="currentColor"
          stroke="currentColor"
          strokeWidth="8"
          strokeLinejoin="round"
          d={sparkle}
        />
      </svg>
    </span>
  );
}
