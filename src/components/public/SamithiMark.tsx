import Image from "next/image";

interface SamithiMarkProps {
  className?: string;
  sizes?: string;
}

/**
 * Official Hygiene Waste Management Samithi seal emblem.
 */
export function SamithiMark({
  className = "h-10 w-10",
  sizes = "64px",
}: SamithiMarkProps) {
  return (
    <Image
      src="/samithi-logo.webp"
      alt="Hygiene Waste Management Samithi official seal"
      width={576}
      height={576}
      sizes={sizes}
      priority
      className={`rounded-full object-cover ${className}`}
    />
  );
}
