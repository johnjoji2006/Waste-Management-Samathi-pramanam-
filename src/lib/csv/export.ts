import type { ShopWithStatus } from "@/types/database";

const FORMULA_PREFIX_REGEX = /^[\t\r ]*[=+\-@]|^[\t\r]/;

/**
 * Prevents spreadsheet formula injection (CSV/DDE injection) by prefixing
 * dangerous leading characters with a single quote.
 */
export function sanitizeCsvFormula(value: string): string {
  if (FORMULA_PREFIX_REGEX.test(value)) {
    return `'${value}`;
  }
  return value;
}

/**
 * Escapes a single cell value according to RFC 4180 after applying
 * formula-injection neutralization.
 */
export function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) {
    return "";
  }
  const raw = String(value);
  const safe = sanitizeCsvFormula(raw);
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export const CSV_HEADERS = [
  "uid",
  "shop_name",
  "owner_name",
  "owner_email",
  "phone",
  "address",
  "ward",
  "issue_date",
  "valid_until",
  "stored_status",
  "computed_status",
  "revoked_reason",
  "revoked_at",
  "created_by",
  "created_at",
  "updated_at",
  "scan_count",
  "last_scanned_at",
  "verification_url",
] as const;

/**
 * Builds a UTF-8 with BOM CSV string so Microsoft Excel opens Malayalam
 * and other Unicode characters accurately without garbling.
 */
export function buildShopsCsv(rows: ShopWithStatus[], siteUrl: string): string {
  const cleanSiteUrl = siteUrl.replace(/\/+$/, "");
  const headerLine = CSV_HEADERS.join(",");

  const dataLines = rows.map((row) => {
    const verificationUrl = `${cleanSiteUrl}/verify/${row.uid}`;
    const cells: unknown[] = [
      row.uid,
      row.shop_name,
      row.owner_name,
      row.owner_email ?? "",
      row.phone ?? "",
      row.address,
      row.ward,
      row.issue_date,
      row.valid_until,
      row.status,
      row.computed_status,
      row.revoked_reason ?? "",
      row.revoked_at ?? "",
      row.created_by,
      row.created_at,
      row.updated_at,
      row.scan_count,
      row.last_scanned_at ?? "",
      verificationUrl,
    ];
    return cells.map(escapeCsvCell).join(",");
  });

  // Prepend UTF-8 BOM (\uFEFF)
  return `\uFEFF${[headerLine, ...dataLines].join("\r\n")}`;
}
