export type StaffRole = "creator" | "super_admin";
export type StoredShopStatus = "active" | "revoked";
export type ComputedShopStatus = "active" | "expired" | "revoked";

export type AuditAction =
  | "create"
  | "update"
  | "status_change"
  | "revoke"
  | "reinstate"
  | "delete"
  | "restore"
  | "purge"
  | "export"
  | "staff_change"
  | "login_denied";

export interface StaffMember {
  id: string;
  email: string;
  full_name: string;
  role: StaffRole;
  is_active: boolean;
  created_at: string;
}

export interface ShopRow {
  id: string;
  uid: string;
  shop_name: string;
  owner_name: string;
  phone: string | null;
  address: string;
  ward: string;
  district?: string | null;
  issue_date: string;
  valid_until: string;
  status: StoredShopStatus;
  revoked_reason: string | null;
  revoked_at: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
  scan_count: number;
  last_scanned_at: string | null;
}

export interface ShopWithStatus extends ShopRow {
  computed_status: ComputedShopStatus;
}

export type ShopLetterpadData = Pick<
  ShopWithStatus,
  | "id"
  | "uid"
  | "shop_name"
  | "owner_name"
  | "address"
  | "ward"
  | "district"
  | "issue_date"
  | "valid_until"
  | "status"
  | "computed_status"
>;

export type ShopListItem = ShopLetterpadData &
  Pick<ShopWithStatus, "scan_count" | "created_by" | "created_at">;

export type ShopDetailItem = Omit<ShopWithStatus, "updated_at">;

export type RevocationShopItem = Pick<
  ShopWithStatus,
  "id" | "uid" | "shop_name" | "ward" | "status" | "computed_status" | "revoked_reason"
>;

export interface PublicVerifiedShop {
  uid: string;
  shop_name: string;
  owner_name: string;
  address: string;
  ward: string;
  district?: string | null;
  issue_date: string;
  valid_until: string;
  computed_status: ComputedShopStatus;
}

export interface AuditLogEntry {
  id: string;
  action: AuditAction;
  entity: string;
  entity_id: string | null;
  actor_email: string;
  details: Record<string, unknown>;
  created_at: string;
}

export interface ScanAnomalyRow {
  id: string;
  uid: string;
  shop_name: string;
  ward: string;
  computed_status: ComputedShopStatus;
  scan_count: number;
  scans_last_24h: number;
  last_scanned_at: string | null;
}

export interface RecycleBinShopItem {
  id: string;
  uid: string;
  shop_name: string;
  owner_name: string;
  ward: string;
  revoked_reason: string | null;
  deleted_at: string;
  deleted_by: string | null;
  delete_reason: string | null;
  purge_at: string;
}

export type LetterpadElementKind =
  "image" | "text" | "divider" | "shop_details" | "validity_row" | "qr_block";

export interface LetterpadElement {
  id: string;
  kind: LetterpadElementKind;
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  visible: boolean;
  locked?: boolean;
  // Text / block styling
  text?: string;
  fontSize?: number;
  bold?: boolean;
  underline?: boolean;
  align?: "left" | "center" | "right";
  color?: string;
  // Image source (public path or compressed data URL)
  src?: string;
  // Divider thickness
  thickness?: number;
}

export interface LetterpadLayoutConfig {
  version: 1;
  showAntiCopyBorder: boolean;
  items: LetterpadElement[];
}

export interface LetterpadSettings {
  phones: string;
  contact_line: string;
  heading: string;
  opening_line: string;
  closing_paragraph: string;
  pcb_consent_line: string;
  default_district: string;
  signatory_label: string;
  layout_json?: LetterpadLayoutConfig | null;
}
