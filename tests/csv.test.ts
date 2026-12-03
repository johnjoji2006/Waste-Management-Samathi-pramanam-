import { describe, it, expect } from "vitest";
import { buildShopsCsv, escapeCsvCell, sanitizeCsvFormula } from "@/lib/csv/export";
import type { ShopWithStatus } from "@/types/database";

describe("CSV escaping, formula-injection protection, and UTF-8 BOM", () => {
  it("prefixes dangerous spreadsheet formula starters with a single quote", () => {
    expect(sanitizeCsvFormula("=CMD|'/C calc'!A0")).toBe("'=CMD|'/C calc'!A0");
    expect(sanitizeCsvFormula("+1234")).toBe("'+1234");
    expect(sanitizeCsvFormula("-1+1")).toBe("'-1+1");
    expect(sanitizeCsvFormula("@SUM(A1:A2)")).toBe("'@SUM(A1:A2)");
    expect(sanitizeCsvFormula("\t=1+1")).toBe("'\t=1+1");
    expect(sanitizeCsvFormula("  =HYPERLINK()")).toBe("'  =HYPERLINK()");
    expect(sanitizeCsvFormula("Normal Shop Name")).toBe("Normal Shop Name");
  });

  it("escapes commas, quotes, newlines, and preserves Malayalam UTF-8 text", () => {
    expect(escapeCsvCell('Shop "A", Ward 4')).toBe('"Shop ""A"", Ward 4"');
    expect(escapeCsvCell("Line 1\nLine 2")).toBe('"Line 1\nLine 2"');
    expect(escapeCsvCell("മലയാളം കട")).toBe("മലയാളം കട");
    expect(escapeCsvCell(null)).toBe("");
  });

  it("builds CSV with UTF-8 BOM and verification_url column", () => {
    const sampleShop: ShopWithStatus = {
      id: "00000000-0000-0000-0000-000000000001",
      uid: "HWMS-8K9P2X4M",
      shop_name: "=Malabar Store",
      owner_name: "രാജേഷ് നായർ",
      owner_email: "malabar@example.com",
      phone: "+919847000000",
      address: "MG Road, Kochi",
      ward: "Ward 12",
      issue_date: "2026-12-01",
      valid_until: "2027-12-01",
      status: "active",
      computed_status: "active",
      revoked_reason: null,
      revoked_at: null,
      created_by: "staff@example.com",
      created_at: "2026-12-01T08:00:00Z",
      updated_at: "2026-12-01T08:00:00Z",
      scan_count: 3,
      last_scanned_at: "2026-12-01T09:00:00Z",
    };

    const csv = buildShopsCsv([sampleShop], "https://pramanam.vercel.app/");
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain("'=Malabar Store");
    expect(csv).toContain("'+919847000000");
    expect(csv).toContain("രാജേഷ് നായർ");
    expect(csv).toContain("https://pramanam.vercel.app/verify/HWMS-8K9P2X4M");
  });
});
