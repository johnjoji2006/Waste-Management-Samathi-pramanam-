import Image from "next/image";

interface SamathiMarkProps {
  className?: string;
  sizes?: string;
}

/**
 * Official Hygiene Waste Management Samathi seal emblem.
 */
export function SamathiMark({
  className = "h-10 w-10",
  sizes = "64px",
}: SamathiMarkProps) {
  return (
    <Image
      src="/samathi-logo.webp"
      alt="Hygiene Waste Management Samathi official seal"
      width={576}
      height={576}
      sizes={sizes}
      priority
      className={`rounded-full object-cover ${className}`}
    />
  );
}
