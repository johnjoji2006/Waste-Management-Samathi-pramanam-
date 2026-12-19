import Image from "next/image";

interface SamathiMarkProps {
  className?: string;
}

/**
 * Official Hygiene Waste Management Samathi seal emblem.
 */
export function SamathiMark({ className = "h-10 w-10" }: SamathiMarkProps) {
  return (
    <Image
      src="/samathi-logo.png"
      alt="Hygiene Waste Management Samathi official seal"
      width={96}
      height={96}
      sizes="48px"
      priority
      className={`rounded-full object-cover ${className}`}
    />
  );
}
