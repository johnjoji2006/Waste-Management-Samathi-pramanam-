import writeXlsxFile, { type Row } from "write-excel-file/browser";
import { sanitizeCsvFormula } from "@/lib/csv/export";
import { formatDateIndian } from "@/lib/domain/status";
import type { ComputedShopStatus, ShopWithStatus } from "@/types/database";

export const EXCEL_HEADERS = [
  "Sl. No.",
  "Reference ID",
  "Shop / Establishment Name",
  "Owner / Proprietor Name",
  "Phone Number",
  "Ward / Panchayat",
  "District",
  "Shop Address",
  "Valid From (Issue Date)",
  "Valid Until",
  "Live Status",
  "Stored Status",
  "Revocation Reason",
  "Revoked Date",
  "Verification Scans",
  "Last Scanned",
  "Created By",
  "Registered Date",
  "Verification URL",
] as const;

export const EXCEL_COLUMNS: Array<{ width: number }> = [
  { width: 8 }, // Sl. No.
  { width: 17 }, // Reference ID
  { width: 28 }, // Shop Name
  { width: 24 }, // Owner Name
  { width: 16 }, // Phone
  { width: 22 }, // Ward
  { width: 18 }, // District
  { width: 38 }, // Address
  { width: 18 }, // Valid From
  { width: 16 }, // Valid Until
  { width: 14 }, // Live Status
  { width: 14 }, // Stored Status
  { width: 28 }, // Revocation Reason
  { width: 16 }, // Revoked Date
  { width: 18 }, // Scans
  { width: 16 }, // Last Scanned
  { width: 28 }, // Created By
  { width: 16 }, // Registered Date
  { width: 42 }, // Verification URL
];

function statusStyle(status: ComputedShopStatus): {
  color: string;
  backgroundColor: string;
  label: string;
} {
  if (status === "active") {
    return { color: "#146c38", backgroundColor: "#dcfce7", label: "Active" };
  }
  if (status === "expired") {
    return { color: "#92400e", backgroundColor: "#fef3c7", label: "Expired" };
  }
  return { color: "#991b1b", backgroundColor: "#fee2e2", label: "Revoked" };
}

function textCell(raw: string | null | undefined, options?: { wrap?: boolean; bold?: boolean }) {
  const safe = sanitizeCsvFormula((raw ?? "").trim());
  return {
    type: String,
    value: safe,
    alignVertical: "top" as const,
    wrap: options?.wrap ?? false,
    fontWeight: options?.bold ? ("bold" as const) : undefined,
  };
}

/**
 * Builds typed, styled Excel rows containing all shop, owner, district,
 * validity, revocation, and verification details.
 */
export function buildShopsExcelSheetData(rows: ShopWithStatus[], siteUrl: string): Row[] {
  const cleanSiteUrl = siteUrl.replace(/\/+$/, "");

  const headerRow: Row = EXCEL_HEADERS.map((title) => ({
    type: String,
    value: title,
    fontWeight: "bold",
    color: "#ffffff",
    backgroundColor: "#1a3b8b",
    alignVertical: "center",
    height: 26,
  }));

  const dataRows: Row[] = rows.map((row, idx) => {
    const st = statusStyle(row.computed_status);
    const verificationUrl = `${cleanSiteUrl}/verify/${row.uid}`;

    return [
      { type: Number, value: idx + 1, align: "center", alignVertical: "top" },
      textCell(row.uid, { bold: true }),
      textCell(row.shop_name, { bold: true, wrap: true }),
      textCell(row.owner_name, { wrap: true }),
      textCell(row.phone),
      textCell(row.ward, { wrap: true }),
      textCell(row.district),
      textCell(row.address, { wrap: true }),
      textCell(formatDateIndian(row.issue_date)),
      textCell(formatDateIndian(row.valid_until)),
      {
        type: String,
        value: st.label,
        color: st.color,
        backgroundColor: st.backgroundColor,
        fontWeight: "bold",
        align: "center",
        alignVertical: "top",
      },
      textCell(row.status),
      textCell(row.revoked_reason, { wrap: true }),
      textCell(row.revoked_at ? formatDateIndian(row.revoked_at) : ""),
      { type: Number, value: row.scan_count ?? 0, align: "right", alignVertical: "top" },
      textCell(row.last_scanned_at ? formatDateIndian(row.last_scanned_at) : ""),
      textCell(row.created_by),
      textCell(formatDateIndian(row.created_at)),
      textCell(verificationUrl),
    ];
  });

  return [headerRow, ...dataRows];
}

export async function downloadShopsExcel(
  rows: ShopWithStatus[],
  siteUrl: string,
  fileName: string
): Promise<void> {
  const sheetData = buildShopsExcelSheetData(rows, siteUrl);
  await writeXlsxFile(sheetData, {
    columns: EXCEL_COLUMNS,
    sheet: "Registered Shops",
    stickyRowsCount: 1,
  }).toFile(fileName);
}
