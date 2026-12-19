import { describe, it, expect } from "vitest";
import { buildShopsCsv, escapeCsvCell, sanitizeCsvFormula } from "@/lib/csv/export";
import { buildShopsExcelSheetData, EXCEL_HEADERS } from "@/lib/excel/export";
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

  it("builds styled Excel sheet rows with all shop, owner, district, and validity fields", () => {
    const sampleShop: ShopWithStatus = {
      id: "00000000-0000-0000-0000-000000000002",
      uid: "HWMS-SPQHCDG4",
      shop_name: "Sea fresh fisheries",
      owner_name: "radhika nair",
      phone: "987654321",
      address: "241 kerala",
      ward: "ward 14 kottayam",
      district: "Kottayam",
      issue_date: "2026-12-17",
      valid_until: "2027-12-17",
      status: "active",
      computed_status: "active",
      revoked_reason: null,
      revoked_at: null,
      created_by: "staff@hwms.in",
      created_at: "2026-12-17T08:00:00Z",
      updated_at: "2026-12-17T08:00:00Z",
      scan_count: 19,
      last_scanned_at: "2026-12-17T09:00:00Z",
    };

    const sheet = buildShopsExcelSheetData([sampleShop], "https://hwms.in/");
    expect(sheet).toHaveLength(2);
    expect(sheet[0]).toHaveLength(EXCEL_HEADERS.length);
    const dataRow = sheet[1] as Array<{ value?: unknown }>;
    expect(dataRow[0]?.value).toBe(1);
    expect(dataRow[1]?.value).toBe("HWMS-SPQHCDG4");
    expect(dataRow[2]?.value).toBe("Sea fresh fisheries");
    expect(dataRow[3]?.value).toBe("radhika nair");
    expect(dataRow[6]?.value).toBe("Kottayam");
    expect(dataRow[8]?.value).toBe("17/12/2026");
    expect(dataRow[9]?.value).toBe("17/12/2027");
    expect(dataRow[10]?.value).toBe("Active");
    expect(dataRow[18]?.value).toBe("https://hwms.in/verify/HWMS-SPQHCDG4");
  });
});
