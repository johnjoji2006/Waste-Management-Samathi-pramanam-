import type { LetterpadSettings } from "@/types/database";

/**
 * Central configuration for Hygiene Waste Management Samathi letterhead,
 * legal clearance text, contact details, and PDF/branding defaults.
 *
 * Edit this file to update organization details, contact info, or legal text
 * across the public portal, verification pages, and generated A4 PDF letterpads.
 */
export const SAMATHI_CONFIG = {
  appName: "Pramanam",
  organizationName: "Hygiene Waste Management Samathi",
  organizationShortName: "HWMS Kerala",
  registrationNo: "KTM/TC/379/2024",
  tagline: "Towards a Cleaner and Healthier Tomorrow",
  registrationLine: "Reg. No: KTM/TC/379/2024 • Kottayam • Kerala, India",
  addressLine: "Municipal Trade & Sanitation Office, Kottayam, Kerala - 686001",
  addressCardLines: ["Municipal Trade & Sanitation Office", "Kottayam District, Kerala - 686001"],
  googleMapsUrl: "https://maps.google.com/?q=Kottayam,Kerala",
  phones: ["+91 481 256 0179", "+91 98705 44321"],
  email: "contact@hwmsamathi.in",
  verifyEmail: "verify@hwmsamathi.in",
  contactLine: "Helpline: +91 481 256 0179  |  Email: verify@hwmsamathi.in",
  /**
   * Path to the Samathi seal/logo image in `/public` embedded on the site and A4 PDFs.
   */
  logoPublicPath: "/samathi-logo.png" as string | null,
  letterpadTitleImagePath: "/letterpad-title-ml.jpg" as string | null,
  letterpadStampImagePath: "/samathi-stamp.png" as string | null,
  letterpadPhones: "Ph: 9849516290, 9495334797, 9947231274",
  letterpadHeading: "TO WHOMSOEVER IT MAY CONCERN",
  letterpadOpeningLine: "THIS IS TO CONFIRM THAT THE POULTRY WASTE GENERATED FROM",
  letterpadClosingParagraph:
    "WOULD BE LIFTED BY US, TO AVOID ANY PUBLIC NUISANCE, TO M/s ASHAN EXPORTS & FURNISHERS, INDUSTRIAL DEVELOPMENT AREA, EDAYAR, FOR A PERIOD OF 1 YEAR.",
  letterpadPcbConsentLine: "PCB CONSENT NO. PCB/ESC/IC/CO-49/2022.",
  defaultDistrict: "Kottayam",
  signatoryLabel: "FOR SECRETARY",
  documentTitle: "OFFICIAL WASTE MANAGEMENT & SANITATION CLEARANCE CERTIFICATE",
  documentSubtitle: "Anti-Counterfeit Digitally Verifiable Letterpad",
  legalClearanceParagraphs: [
    "This is to certify that the commercial establishment named below is registered with Hygiene Waste Management Samathi for authorized solid and hygiene waste collection, segregation, and safe disposal in accordance with local body sanitation guidelines.",
    "This letterpad is valid only when verified online via the Reference ID or QR code printed hereon and accompanied by the official physical seal and authorized signature of the Samathi.",
    "Any unauthorized reproduction, alteration, or misuse of this certificate is strictly prohibited and invalidates clearance immediately.",
  ],
  officialDisclaimer:
    "For official verification of issued letterpads and waste management clearance certificates only. Unauthorized reproduction or tampering of QR certificates is a punishable offense.",
  stampLabel: "Official Physical Seal & Authorized Signature",
  defaultValidityDays: 365,
} as const;

export const DEFAULT_LETTERPAD_SETTINGS: LetterpadSettings = {
  phones: SAMATHI_CONFIG.letterpadPhones,
  heading: SAMATHI_CONFIG.letterpadHeading,
  opening_line: SAMATHI_CONFIG.letterpadOpeningLine,
  closing_paragraph: SAMATHI_CONFIG.letterpadClosingParagraph,
  pcb_consent_line: SAMATHI_CONFIG.letterpadPcbConsentLine,
  default_district: SAMATHI_CONFIG.defaultDistrict,
  signatory_label: SAMATHI_CONFIG.signatoryLabel,
};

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
