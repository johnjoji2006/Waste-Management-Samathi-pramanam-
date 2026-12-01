import { CheckCircle2, ClockAlert, ShieldBan, ShieldQuestion } from "lucide-react";
import type { ComputedShopStatus } from "@/types/database";

interface StatusBadgeProps {
  status: ComputedShopStatus | "invalid";
  label: string;
  size?: "sm" | "lg";
}

export function StatusBadge({ status, label, size = "sm" }: StatusBadgeProps) {
  const largePalette =
    status === "active"
      ? "bg-[#146c38] text-white border-[#0f522a]"
      : status === "expired"
        ? "bg-[#d97706] text-white border-[#b45309]"
        : status === "revoked"
          ? "bg-[#b91c1c] text-white border-[#991b1b]"
          : "bg-[#171c1a] text-white border-[#171c1a]";

  const compactPalette =
    status === "active"
      ? "bg-[#16a34a]/10 text-[#146c38] border-[#16a34a]/25"
      : status === "expired"
        ? "bg-[#d97706]/10 text-[#92400e] border-[#d97706]/30"
        : status === "revoked"
          ? "bg-[#dc2626]/10 text-[#991b1b] border-[#dc2626]/25"
          : "bg-[#efece6] text-[#4a524e] border-[#171c1a]/15";

  const Icon =
    status === "active"
      ? CheckCircle2
      : status === "expired"
        ? ClockAlert
        : status === "revoked"
          ? ShieldBan
          : ShieldQuestion;

  if (size === "lg") {
    return (
      <div
        className={`w-full rounded-xl border px-5 py-4 flex items-center justify-center gap-3 ${largePalette}`}
      >
        <Icon className="h-7 w-7 shrink-0" strokeWidth={1.75} aria-hidden="true" />
        <span className="text-2xl font-medium tracking-wide uppercase">{label}</span>
      </div>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium capitalize ${compactPalette}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} aria-hidden="true" />
      {label.toLowerCase()}
    </span>
  );
}
