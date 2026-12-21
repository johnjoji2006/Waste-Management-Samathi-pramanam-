import type { LetterpadSettings } from "@/types/database";

/**
 * Central configuration for Hygiene Waste Management Samithi letterhead,
 * legal clearance text, contact details, and PDF/branding defaults.
 *
 * Edit this file to update organization details, contact info, or legal text
 * across the public portal, verification pages, and generated A4 PDF letterpads.
 */
export const SAMITHI_CONFIG = {
  appName: "Pramanam",
  organizationName: "Hygiene Waste Management Samithi",
  organizationShortName: "HWMS Kerala",
  registrationNo: "KTM/TC/379/2024",
  tagline: "Towards a Cleaner and Healthier Tomorrow",
  registrationLine: "Reg. No: KTM/TC/379/2024 • Kottayam • Kerala, India",
  addressLine: "Hygiene Waste Management Samithi, Girly Tower, Star Junction, Kottayam.",
  addressCardLines: [
    "Hygiene Waste Management Samithi",
    "Girly Tower, Star Junction, Kottayam",
  ],
  googleMapsUrl: "https://www.google.com/maps/search/?api=1&query=9.584063,76.522069",
  googleMapsEmbedUrl:
    "https://www.google.com/maps/embed?origin=mfe&pb=!1m3!2m1!1s9.584063,76.522069!6i17",
  phones: ["+91 98495 16290", "+91 94953 34797", "+91 99472 31274"],
  email: "mail.hwms@gmail.com",
  verifyEmail: "mail.hwms@gmail.com",
  contactLine: "Email: mail.hwms@gmail.com  |  Web: hwms.in",
  /**
   * Path to the Samithi seal/logo image in `/public` embedded on the site and A4 PDFs.
   */
  logoPublicPath: "/samithi-logo.png" as string | null,
  letterpadTitleImagePath: "/letterpad-title-ml.jpg" as string | null,
  letterpadStampImagePath: "/samithi-stamp.png" as string | null,
  letterpadPhones: "Ph: 9849516290, 9495334797, 9947231274",
  letterpadContactLine: "Email: mail.hwms@gmail.com  |  Web: hwms.in",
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
    "This is to certify that the commercial establishment named below is registered with Hygiene Waste Management Samithi for authorized solid and hygiene waste collection, segregation, and safe disposal in accordance with local body sanitation guidelines.",
    "This letterpad is valid only when verified online via the Reference ID or QR code printed hereon and accompanied by the official physical seal and authorized signature of the Samithi.",
    "Any unauthorized reproduction, alteration, or misuse of this certificate is strictly prohibited and invalidates clearance immediately.",
  ],
  officialDisclaimer:
    "For official verification of issued letterpads and waste management clearance certificates only. Unauthorized reproduction or tampering of QR certificates is a punishable offense.",
  stampLabel: "Official Physical Seal & Authorized Signature",
  defaultValidityDays: 365,
} as const;

export const DEFAULT_LETTERPAD_SETTINGS: LetterpadSettings = {
  phones: SAMITHI_CONFIG.letterpadPhones,
  contact_line: SAMITHI_CONFIG.letterpadContactLine,
  heading: SAMITHI_CONFIG.letterpadHeading,
  opening_line: SAMITHI_CONFIG.letterpadOpeningLine,
  closing_paragraph: SAMITHI_CONFIG.letterpadClosingParagraph,
  pcb_consent_line: SAMITHI_CONFIG.letterpadPcbConsentLine,
  default_district: SAMITHI_CONFIG.defaultDistrict,
  signatory_label: SAMITHI_CONFIG.signatoryLabel,
  layout_json: null,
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
