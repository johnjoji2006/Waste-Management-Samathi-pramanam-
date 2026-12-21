import { z } from "zod";
import { UID_REGEX } from "./uid";

const isoDateString = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be in YYYY-MM-DD format");

export const uidLookupSchema = z.object({
  uid: z
    .string()
    .trim()
    .transform((v) => v.toUpperCase())
    .refine((v) => UID_REGEX.test(v), {
      message: "Enter a valid Reference ID (e.g. HWMS-8K9P2X4M)",
    }),
});

export const createShopSchema = z
  .object({
    shop_name: z
      .string()
      .trim()
      .min(2, "Shop name must be at least 2 characters")
      .max(160, "Shop name must be 160 characters or fewer"),
    owner_name: z
      .string()
      .trim()
      .min(2, "Owner name must be at least 2 characters")
      .max(120, "Owner name must be 120 characters or fewer"),
    phone: z.string().trim().max(20, "Phone number is too long").optional().or(z.literal("")),
    address: z
      .string()
      .trim()
      .min(5, "Address must be at least 5 characters")
      .max(400, "Address must be 400 characters or fewer"),
    ward: z
      .string()
      .trim()
      .min(1, "Ward / Building No is required")
      .max(80, "Ward / Building No must be 80 characters or fewer"),
    district: z
      .string()
      .trim()
      .min(2, "District is required")
      .max(80, "District must be 80 characters or fewer"),
    issue_date: isoDateString,
    valid_until: isoDateString,
  })
  .refine((data) => data.valid_until >= data.issue_date, {
    message: "Valid-until date cannot be earlier than issue date",
    path: ["valid_until"],
  });

export const updateShopSchema = z
  .object({
    owner_name: z
      .string()
      .trim()
      .min(2, "Owner name must be at least 2 characters")
      .max(120, "Owner name must be 120 characters or fewer"),
    phone: z.string().trim().max(20, "Phone number is too long").optional().or(z.literal("")),
    address: z
      .string()
      .trim()
      .min(5, "Address must be at least 5 characters")
      .max(400, "Address must be 400 characters or fewer"),
    ward: z
      .string()
      .trim()
      .min(1, "Ward / Building No is required")
      .max(80, "Ward / Building No must be 80 characters or fewer"),
    district: z
      .string()
      .trim()
      .min(2, "District is required")
      .max(80, "District must be 80 characters or fewer"),
    issue_date: isoDateString,
    valid_until: isoDateString,
  })
  .refine((data) => data.valid_until >= data.issue_date, {
    message: "Valid-until date cannot be earlier than issue date",
    path: ["valid_until"],
  });

export const staffCreateSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid Google email address"),
  full_name: z
    .string()
    .trim()
    .min(2, "Full name must be at least 2 characters")
    .max(120, "Full name is too long"),
  role: z.enum(["creator", "super_admin"]),
});

export const revokeReasonSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(3, "Provide a clear revocation reason (at least 3 characters)")
    .max(300, "Reason must be 300 characters or fewer"),
});

export const letterpadSettingsSchema = z.object({
  phones: z.string().trim().min(3, "Phone line is required").max(160),
  contact_line: z.string().trim().min(3, "Email / website line is required").max(200),
  heading: z.string().trim().min(3, "Heading is required").max(160),
  opening_line: z.string().trim().min(5, "Opening line is required").max(300),
  closing_paragraph: z.string().trim().min(10, "Clearance paragraph is required").max(800),
  pcb_consent_line: z.string().trim().min(3, "PCB consent line is required").max(200),
  default_district: z.string().trim().min(2, "Default district is required").max(80),
  signatory_label: z.string().trim().min(2, "Signatory label is required").max(80),
});

export type CreateShopInput = z.infer<typeof createShopSchema>;
export type UpdateShopInput = z.infer<typeof updateShopSchema>;
export type StaffCreateInput = z.infer<typeof staffCreateSchema>;
export type LetterpadSettingsInput = z.infer<typeof letterpadSettingsSchema>;
