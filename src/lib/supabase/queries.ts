/**
 * Explicit column projections for Supabase queries so list, admin, and detail views
 * never use `select("*")` to transfer unused columns over the network.
 */

export const SHOP_LIST_COLUMNS =
  "id, uid, shop_name, owner_name, address, ward, district, issue_date, valid_until, status, computed_status, scan_count, created_by, created_at" as const;

export const SHOP_DETAIL_COLUMNS =
  "id, uid, shop_name, owner_name, phone, address, ward, district, issue_date, valid_until, status, computed_status, revoked_reason, revoked_at, created_by, created_at, scan_count, last_scanned_at" as const;

export const SHOP_EXPORT_COLUMNS =
  "id, uid, shop_name, owner_name, phone, address, ward, district, issue_date, valid_until, status, computed_status, revoked_reason, revoked_at, created_by, created_at, updated_at, scan_count, last_scanned_at" as const;

export const REVOCATION_SHOP_COLUMNS =
  "id, uid, shop_name, ward, status, computed_status, revoked_reason" as const;

export const STAFF_COLUMNS = "id, email, full_name, role, is_active, created_at" as const;

export const AUDIT_LOG_COLUMNS =
  "id, action, entity, entity_id, actor_email, details, created_at" as const;
