/**
 * Central configuration for Hygiene Waste Management Samathi letterhead,
 * legal clearance text, and PDF/branding defaults.
 *
 * Edit this file to update organization details, contact info, or legal text
 * across both the web portal and generated A4 PDF letterpads.
 */
export const SAMATHI_CONFIG = {
  appName: "Pramanam",
  organizationName: "Hygiene Waste Management Samathi",
  organizationShortName: "HWMS Kerala",
  registrationLine: "Registered Waste Management & Sanitation Body • Kerala, India",
  addressLine: "Office Address Placeholder, Grama Panchayat / Municipality Road, Kerala - 680001",
  contactLine: "Phone: +91-0000-000000  |  Email: contact@hwms-samathi.org.example",
  /**
   * Optional path to a PNG/JPG logo in `/public` (e.g., "/samathi-logo.png").
   * When null, the PDF generator renders a crisp monochrome vector seal placeholder.
   */
  logoPublicPath: null as string | null,
  documentTitle: "OFFICIAL WASTE MANAGEMENT & SANITATION CLEARANCE CERTIFICATE",
  documentSubtitle: "Anti-Counterfeit Digitally Verifiable Letterpad",
  legalClearanceParagraphs: [
    "This is to certify that the commercial establishment named below is registered with Hygiene Waste Management Samathi for authorized solid and hygiene waste collection, segregation, and safe disposal in accordance with local body sanitation guidelines.",
    "This letterpad is valid only when verified online via the Reference ID or QR code printed hereon and accompanied by the official physical seal and authorized signature of the Samathi.",
    "Any unauthorized reproduction, alteration, or misuse of this certificate is strictly prohibited and invalidates clearance immediately.",
  ],
  stampLabel: "Official Physical Seal & Authorized Signature",
  defaultValidityDays: 365,
} as const;

export function getPublicSiteUrl(): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configured) {
    return configured.replace(/\/+$/, "");
  }
  if (typeof window !== "undefined" && window.location?.origin) {
    return window.location.origin;
  }
  return "http://localhost:3000";
}
