import { describe, it, expect } from "vitest";
import {
  getCurrentIndianFYStartYear,
  getIndianFYQuarterOptions,
  getIndianFYQuarterRange,
} from "@/lib/domain/fiscal-year";

describe("Indian Financial Year (Apr–Mar) quarter logic", () => {
  it("computes FY start year across March/April boundary in IST", () => {
    // March 31, 2027 IST -> still FY 2026-27
    expect(getCurrentIndianFYStartYear(new Date("2027-03-31T10:00:00+05:30"))).toBe(2026);
    // April 1, 2027 IST -> FY 2027-28
    expect(getCurrentIndianFYStartYear(new Date("2027-04-01T00:05:00+05:30"))).toBe(2027);
    // December 1, 2026 IST -> FY 2026-27
    expect(getCurrentIndianFYStartYear(new Date("2026-12-01T12:00:00+05:30"))).toBe(2026);
  });

  it("returns exact inclusive ranges for Q1-Q4", () => {
    expect(getIndianFYQuarterRange(2026, 1)).toMatchObject({
      startDate: "2026-04-01",
      endDate: "2026-06-30",
      label: "FY 2026-27 Q1 (Apr–Jun)",
    });
    expect(getIndianFYQuarterRange(2026, 2)).toMatchObject({
      startDate: "2026-07-01",
      endDate: "2026-09-30",
    });
    expect(getIndianFYQuarterRange(2026, 3)).toMatchObject({
      startDate: "2026-10-01",
      endDate: "2026-12-31",
    });
    expect(getIndianFYQuarterRange(2026, 4)).toMatchObject({
      startDate: "2027-01-01",
      endDate: "2027-03-31",
      label: "FY 2026-27 Q4 (Jan–Mar)",
    });
  });

  it("builds 12 quarter options covering 3 financial years", () => {
    const opts = getIndianFYQuarterOptions(new Date("2026-12-01T12:00:00+05:30"));
    expect(opts).toHaveLength(12);
    expect(opts[0].fyStartYear).toBe(2026);
  });
});
