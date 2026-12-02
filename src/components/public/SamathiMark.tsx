/* eslint-disable @next/next/no-img-element */
interface SamathiMarkProps {
  className?: string;
}

/**
 * Official Hygiene Waste Management Samathi seal emblem.
 */
export function SamathiMark({ className = "h-10 w-10" }: SamathiMarkProps) {
  return (
    <img
      src="/samathi-logo.png"
      alt="Hygiene Waste Management Samathi official seal"
      className={`rounded-full object-cover ${className}`}
    />
  );
}
