import type { ComputedShopStatus, StoredShopStatus } from "@/types/database";

/**
 * Returns today's calendar date (YYYY-MM-DD) in Asia/Kolkata (IST),
 * matching the PostgreSQL `compute_shop_status` function.
 */
export function getTodayInIst(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

/**
 * Derives live certificate status from stored status + valid_until date.
 * "expired" is never persisted; it flips automatically when valid_until < today (IST).
 */
export function deriveShopStatus(
  storedStatus: StoredShopStatus,
  validUntil: string,
  referenceDateIst?: string
): ComputedShopStatus {
  if (storedStatus === "revoked") {
    return "revoked";
  }
  const today = referenceDateIst ?? getTodayInIst();
  if (validUntil < today) {
    return "expired";
  }
  return "active";
}

/**
 * Formats an ISO date string (YYYY-MM-DD) into DD/MM/YYYY for Indian display.
 */
export function formatDateIndian(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate.trim());
  if (!match) return isoDate;
  return `${match[3]}/${match[2]}/${match[1]}`;
}

const SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

/**
 * Formats an ISO date string (YYYY-MM-DD) into "17 Dec 2026" for certificate cards.
 */
export function formatDateCertificate(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate.trim());
  if (!match) return isoDate;
  const monthIdx = Number(match[2]) - 1;
  const monthLabel = SHORT_MONTHS[monthIdx] ?? match[2];
  return `${Number(match[3])} ${monthLabel} ${match[1]}`;
}

export function addDaysIsoDate(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

/**
 * Formats an ISO timestamp (e.g. Postgres `created_at`) into "21/12/2026, 10:48 pm" in IST.
 */
export function formatDateTimeIst(isoTimestamp: string): string {
  const dt = new Date(isoTimestamp);
  if (Number.isNaN(dt.getTime())) return isoTimestamp;
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(dt);
}
