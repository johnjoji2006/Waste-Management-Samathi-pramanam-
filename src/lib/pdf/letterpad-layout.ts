import { SAMITHI_CONFIG } from "@/config/samithi";
import type { LetterpadElement, LetterpadLayoutConfig, LetterpadSettings } from "@/types/database";

export const A4_WIDTH = 595.28;
export const A4_HEIGHT = 841.89;

export function createDefaultLetterpadLayout(
  settings?: Partial<LetterpadSettings>
): LetterpadLayoutConfig {
  const phones = settings?.phones ?? SAMITHI_CONFIG.letterpadPhones;
  const contactLine = settings?.contact_line ?? SAMITHI_CONFIG.letterpadContactLine;
  const heading = settings?.heading ?? SAMITHI_CONFIG.letterpadHeading;
  const openingLine = settings?.opening_line ?? SAMITHI_CONFIG.letterpadOpeningLine;
  const closingParagraph = settings?.closing_paragraph ?? SAMITHI_CONFIG.letterpadClosingParagraph;
  const pcbConsent = settings?.pcb_consent_line ?? SAMITHI_CONFIG.letterpadPcbConsentLine;
  const signatoryLabel = settings?.signatory_label ?? SAMITHI_CONFIG.signatoryLabel;

  const items: LetterpadElement[] = [
    {
      id: "logo",
      kind: "image",
      label: "Samithi Seal Logo",
      x: 56,
      y: 44,
      width: 104,
      height: 104,
      rotation: 0,
      visible: true,
      locked: true,
      src: SAMITHI_CONFIG.logoPublicPath ?? "/samithi-logo.png",
    },
    {
      id: "title_banner",
      kind: "image",
      label: "Malayalam Header Banner",
      x: 186,
      y: 38,
      width: 345,
      height: 115,
      rotation: 0,
      visible: true,
      locked: true,
      src: SAMITHI_CONFIG.letterpadTitleImagePath ?? "/letterpad-title-ml.jpg",
    },
    {
      id: "phones",
      kind: "text",
      label: "Phone Numbers",
      x: 174,
      y: 155,
      width: 365,
      height: 18,
      rotation: 0,
      visible: true,
      locked: true,
      text: phones,
      fontSize: 11,
      bold: true,
      align: "center",
      color: "#0f172a",
    },
    {
      id: "contact_line",
      kind: "text",
      label: "Email & Website",
      x: 174,
      y: 172,
      width: 365,
      height: 16,
      rotation: 0,
      visible: true,
      locked: true,
      text: contactLine,
      fontSize: 9.5,
      bold: true,
      align: "center",
      color: "#08247a",
    },
    {
      id: "divider",
      kind: "divider",
      label: "Header Divider Bar",
      x: 56,
      y: 194,
      width: 483,
      height: 4,
      rotation: 0,
      visible: true,
      locked: true,
      color: "#08247a",
      thickness: 2.2,
    },
    {
      id: "heading",
      kind: "text",
      label: "Document Heading",
      x: 56,
      y: 220,
      width: 483,
      height: 24,
      rotation: 0,
      visible: true,
      locked: true,
      text: heading,
      fontSize: 14,
      bold: true,
      underline: true,
      align: "center",
      color: "#0f172a",
    },
    {
      id: "opening_line",
      kind: "text",
      label: "Opening Confirmation Line",
      x: 56,
      y: 270,
      width: 483,
      height: 24,
      rotation: 0,
      visible: true,
      locked: true,
      text: openingLine,
      fontSize: 10.8,
      bold: false,
      align: "left",
      color: "#0f172a",
    },
    {
      id: "shop_details",
      kind: "shop_details",
      label: "Shop & District Details",
      x: 56,
      y: 294,
      width: 483,
      height: 106,
      rotation: 0,
      visible: true,
      locked: true,
      fontSize: 10.8,
      color: "#0f172a",
    },
    {
      id: "closing_paragraph",
      kind: "text",
      label: "Clearance Body Paragraph",
      x: 56,
      y: 410,
      width: 483,
      height: 54,
      rotation: 0,
      visible: true,
      locked: true,
      text: closingParagraph,
      fontSize: 10.8,
      bold: false,
      align: "left",
      color: "#0f172a",
    },
    {
      id: "pcb_consent",
      kind: "text",
      label: "PCB Consent Line",
      x: 56,
      y: 468,
      width: 483,
      height: 22,
      rotation: 0,
      visible: true,
      locked: true,
      text: pcbConsent,
      fontSize: 10.8,
      bold: false,
      align: "left",
      color: "#0f172a",
    },
    {
      id: "validity_row",
      kind: "validity_row",
      label: "Valid From / Valid Until",
      x: 56,
      y: 514,
      width: 483,
      height: 24,
      rotation: 0,
      visible: true,
      locked: true,
      fontSize: 10.8,
      color: "#0f172a",
    },
    {
      id: "stamp",
      kind: "image",
      label: "Official Seal & Stamp",
      x: 56,
      y: 650,
      width: 248,
      height: 92,
      rotation: 0,
      visible: true,
      locked: true,
      src: SAMITHI_CONFIG.letterpadStampImagePath ?? "/samithi-stamp.png",
    },
    {
      id: "signatory",
      kind: "text",
      label: "Signatory Label",
      x: 56,
      y: 756,
      width: 200,
      height: 20,
      rotation: 0,
      visible: true,
      locked: true,
      text: signatoryLabel,
      fontSize: 10.5,
      bold: false,
      align: "left",
      color: "#0f172a",
    },
    {
      id: "qr_block",
      kind: "qr_block",
      label: "Verification QR & Ref ID",
      x: 400,
      y: 632,
      width: 136,
      height: 152,
      rotation: 0,
      visible: true,
      locked: true,
      fontSize: 10,
      color: "#0f172a",
    },
  ];

  return {
    version: 1,
    showAntiCopyBorder: true,
    items,
  };
}

export function resolveLetterpadLayout(settings: LetterpadSettings): LetterpadLayoutConfig {
  if (settings.layout_json && Array.isArray(settings.layout_json.items)) {
    return {
      version: 1,
      showAntiCopyBorder: settings.layout_json.showAntiCopyBorder ?? true,
      items: settings.layout_json.items,
    };
  }
  return createDefaultLetterpadLayout(settings);
}

/**
 * Compresses/resizes an uploaded image on an offscreen canvas so custom seals,
 * logos, and stamps remain sharp in A4 PDFs while staying compact in Postgres.
 */
export async function compressUploadedImage(
  file: File,
  maxDimension = 900
): Promise<{ src: string; width: number; height: number }> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Could not read uploaded image."));
      el.src = objectUrl;
    });

    const scale = Math.min(1, maxDimension / Math.max(img.naturalWidth, img.naturalHeight));
    const targetW = Math.max(1, Math.round(img.naturalWidth * scale));
    const targetH = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement("canvas");
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Canvas context unavailable.");
    }
    ctx.drawImage(img, 0, 0, targetW, targetH);

    // Keep PNG when file is PNG/WebP to preserve transparency on seals/logos
    const isJpeg = file.type === "image/jpeg" || file.type === "image/jpg";
    const src = isJpeg ? canvas.toDataURL("image/jpeg", 0.88) : canvas.toDataURL("image/png");
    return { src, width: targetW, height: targetH };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
