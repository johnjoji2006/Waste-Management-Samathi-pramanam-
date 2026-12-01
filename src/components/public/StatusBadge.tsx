import { CheckCircle2, ClockAlert, ShieldBan, ShieldQuestion } from "lucide-react";
import type { ComputedShopStatus } from "@/types/database";

interface StatusBadgeProps {
  status: ComputedShopStatus | "invalid";
  label: string;
  size?: "sm" | "lg";
}

export function StatusBadge({ status, label, size = "sm" }: StatusBadgeProps) {
  const palette =
    status === "active"
      ? "bg-emerald-700 text-white border-emerald-900"
      : status === "expired"
        ? "bg-amber-500 text-slate-950 border-amber-700"
        : status === "revoked"
          ? "bg-red-700 text-white border-red-900"
          : "bg-slate-800 text-white border-slate-950";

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
        className={`w-full rounded-2xl border-2 px-5 py-5 flex items-center justify-center gap-3 shadow-sm ${palette}`}
      >
        <Icon className="h-8 w-8 shrink-0" aria-hidden="true" />
        <span className="text-2xl sm:text-3xl font-extrabold tracking-wide uppercase">
          {label}
        </span>
      </div>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide ${palette}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      {label}
    </span>
  );
}
