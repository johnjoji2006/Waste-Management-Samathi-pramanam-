interface SamathiMarkProps {
  className?: string;
}

/**
 * Signature double-ring municipal seal mark for Pramanam.
 */
export function SamathiMark({ className = "h-7 w-7" }: SamathiMarkProps) {
  return (
    <svg viewBox="0 0 32 32" fill="none" aria-hidden="true" className={className}>
      <circle cx="16" cy="16" r="14" stroke="currentColor" strokeWidth="1.5" />
      <circle
        cx="16"
        cy="16"
        r="10.5"
        stroke="currentColor"
        strokeWidth="1"
        strokeDasharray="2 1.5"
      />
      <path
        d="M11.5 16.5L14.5 19.5L21 13"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
