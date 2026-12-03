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

export function LoadingMark({ label }: { label: string }) {
  return (
    <span className="loading-mark" role="status">
      <svg viewBox="672 425 196 188" role="img" aria-label={label} focusable="false">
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
