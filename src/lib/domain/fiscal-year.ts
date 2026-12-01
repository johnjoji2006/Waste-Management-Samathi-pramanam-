export type IndianFYQuarter = 1 | 2 | 3 | 4;

export interface QuarterDateRange {
  fyStartYear: number;
  quarter: IndianFYQuarter;
  startDate: string;
  endDate: string;
  label: string;
}

/**
 * Returns the starting calendar year of the Indian Financial Year (Apr-Mar)
 * for the given date in IST. E.g. Jan-Mar 2027 -> 2026 (FY 2026-27).
 */
export function getCurrentIndianFYStartYear(now: Date = new Date()): number {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(now);

  const year = Number(parts.find((p) => p.type === "year")?.value ?? now.getUTCFullYear());
  const month = Number(parts.find((p) => p.type === "month")?.value ?? now.getUTCMonth() + 1);

  return month <= 3 ? year - 1 : year;
}

/**
 * Computes exact YYYY-MM-DD inclusive date range for an Indian FY quarter:
 * - Q1: Apr 1 - Jun 30
 * - Q2: Jul 1 - Sep 30
 * - Q3: Oct 1 - Dec 31
 * - Q4: Jan 1 - Mar 31 (next calendar year)
 */
export function getIndianFYQuarterRange(
  fyStartYear: number,
  quarter: IndianFYQuarter
): QuarterDateRange {
  const fySuffix = String((fyStartYear + 1) % 100).padStart(2, "0");
  const fyLabel = `FY ${fyStartYear}-${fySuffix}`;

  switch (quarter) {
    case 1:
      return {
        fyStartYear,
        quarter,
        startDate: `${fyStartYear}-04-01`,
        endDate: `${fyStartYear}-06-30`,
        label: `${fyLabel} Q1 (Apr–Jun)`,
      };
    case 2:
      return {
        fyStartYear,
        quarter,
        startDate: `${fyStartYear}-07-01`,
        endDate: `${fyStartYear}-09-30`,
        label: `${fyLabel} Q2 (Jul–Sep)`,
      };
    case 3:
      return {
        fyStartYear,
        quarter,
        startDate: `${fyStartYear}-10-01`,
        endDate: `${fyStartYear}-12-31`,
        label: `${fyLabel} Q3 (Oct–Dec)`,
      };
    case 4: {
      const nextYear = fyStartYear + 1;
      return {
        fyStartYear,
        quarter,
        startDate: `${nextYear}-01-01`,
        endDate: `${nextYear}-03-31`,
        label: `${fyLabel} Q4 (Jan–Mar)`,
      };
    }
  }
}

export function getIndianFYQuarterOptions(now: Date = new Date()): QuarterDateRange[] {
  const currentFy = getCurrentIndianFYStartYear(now);
  const years = [currentFy, currentFy - 1, currentFy - 2];
  const quarters: IndianFYQuarter[] = [1, 2, 3, 4];

  const options: QuarterDateRange[] = [];
  for (const yr of years) {
    for (const q of quarters) {
      options.push(getIndianFYQuarterRange(yr, q));
    }
  }
  return options;
}
