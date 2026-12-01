import { describe, it, expect } from "vitest";
import { addDaysIsoDate, deriveShopStatus, formatDateIndian } from "@/lib/domain/status";

describe("Shop status derivation and date helpers", () => {
  it("returns active when stored status is active and valid_until >= today", () => {
    expect(deriveShopStatus("active", "2026-12-31", "2026-12-01")).toBe("active");
    expect(deriveShopStatus("active", "2026-12-01", "2026-12-01")).toBe("active");
  });

  it("derives expired automatically when valid_until < today", () => {
    expect(deriveShopStatus("active", "2026-11-30", "2026-12-01")).toBe("expired");
  });

  it("always returns revoked when stored status is revoked regardless of valid_until", () => {
    expect(deriveShopStatus("revoked", "2030-01-01", "2026-12-01")).toBe("revoked");
    expect(deriveShopStatus("revoked", "2020-01-01", "2026-12-01")).toBe("revoked");
  });

  it("formats ISO dates to Indian DD/MM/YYYY", () => {
    expect(formatDateIndian("2026-12-01")).toBe("01/12/2026");
    expect(formatDateIndian("2027-03-31T10:15:00Z")).toBe("31/03/2027");
  });

  it("adds days to ISO date accurately", () => {
    expect(addDaysIsoDate("2026-12-01", 365)).toBe("2027-12-01");
  });
});
