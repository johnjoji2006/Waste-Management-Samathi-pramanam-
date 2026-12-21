import {
  PDFDocument,
  StandardFonts,
  degrees,
  rgb,
  type PDFFont,
  type PDFImage,
  type PDFPage,
} from "pdf-lib";
import QRCode from "qrcode";
import { SAMITHI_CONFIG, DEFAULT_LETTERPAD_SETTINGS, getPublicSiteUrl } from "@/config/samithi";
import { formatDateIndian } from "@/lib/domain/status";
import { createClient } from "@/lib/supabase/client";
import { getCachedOrFetch } from "@/lib/cache/client-cache";
import { A4_HEIGHT, A4_WIDTH, resolveLetterpadLayout } from "@/lib/pdf/letterpad-layout";
import type {
  LetterpadElement,
  LetterpadLayoutConfig,
  LetterpadSettings,
  ShopLetterpadData,
} from "@/types/database";

/**
 * Replaces characters outside standard WinAnsi range so pdf-lib built-in fonts
 * never throw during client-side PDF generation.
 */
export function toWinAnsiSafe(input: string): string {
  return input
    .replace(/\r\n/g, "\n")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\u2022/g, "*")
    .replace(/[^\x20-\x7E\xA0-\xFF\n]/g, "?");
}

function breakLongWord(
  word: string,
  font: PDFFont,
  fontSize: number,
  maxWidth: number
): string[] {
  const parts: string[] = [];
  let chunk = "";
  for (const ch of word) {
    const candidate = chunk + ch;
    if (chunk.length > 0 && font.widthOfTextAtSize(candidate, fontSize) > maxWidth) {
      parts.push(chunk);
      chunk = ch;
    } else {
      chunk = candidate;
    }
  }
  if (chunk) parts.push(chunk);
  return parts;
}

export function wrapText(
  text: string,
  font: PDFFont,
  fontSize: number,
  maxWidth: number
): string[] {
  const safe = toWinAnsiSafe(text);
  const paragraphs = safe.split("\n");
  const lines: string[] = [];

  for (const para of paragraphs) {
    const rawWords = para.trim().split(/\s+/).filter(Boolean);
    if (rawWords.length === 0) {
      lines.push("");
      continue;
    }

    const words: string[] = [];
    for (const w of rawWords) {
      if (font.widthOfTextAtSize(w, fontSize) > maxWidth) {
        words.push(...breakLongWord(w, font, fontSize, maxWidth));
      } else {
        words.push(w);
      }
    }

    let currentLine = words[0];
    for (let i = 1; i < words.length; i++) {
      const candidate = `${currentLine} ${words[i]}`;
      if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
        currentLine = candidate;
      } else {
        lines.push(currentLine);
        currentLine = words[i];
      }
    }
    lines.push(currentLine);
  }

  return lines;
}

function dataUrlToUint8Array(dataUrl: string): Uint8Array {
  const base64 = dataUrl.split(",")[1] ?? "";
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function hexToRgb(hex?: string): ReturnType<typeof rgb> {
  const clean = (hex ?? "").trim().replace("#", "");
  if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    const r = parseInt(clean.slice(0, 2), 16) / 255;
    const g = parseInt(clean.slice(2, 4), 16) / 255;
    const b = parseInt(clean.slice(4, 6), 16) / 255;
    return rgb(r, g, b);
  }
  return rgb(0.06, 0.06, 0.07);
}

function rotatePointAroundCenter(
  px: number,
  py: number,
  cx: number,
  cy: number,
  rotationDeg: number
): { x: number; y: number } {
  if (!rotationDeg) return { x: px, y: py };
  const alpha = (-rotationDeg * Math.PI) / 180;
  const cos = Math.cos(alpha);
  const sin = Math.sin(alpha);
  const dx = px - cx;
  const dy = py - cy;
  return {
    x: cx + dx * cos - dy * sin,
    y: cy + dx * sin + dy * cos,
  };
}

export async function fetchEmbeddedImage(
  pdfDoc: PDFDocument,
  src: string | null | undefined
): Promise<PDFImage | null> {
  if (!src) return null;
  try {
    if (src.startsWith("data:")) {
      const bytes = dataUrlToUint8Array(src);
      const isPng = src.startsWith("data:image/png");
      return isPng ? await pdfDoc.embedPng(bytes) : await pdfDoc.embedJpg(bytes);
    }
    const resp = await fetch(src);
    if (!resp.ok) return null;
    const bytes = await resp.arrayBuffer();
    const isPng = src.toLowerCase().endsWith(".png");
    return isPng ? await pdfDoc.embedPng(bytes) : await pdfDoc.embedJpg(bytes);
  } catch {
    return null;
  }
}

function drawAntiCopyBorderAndMicrotext(
  page: PDFPage,
  width: number,
  height: number,
  uid: string,
  font: PDFFont
) {
  const margin = 24;
  const innerMargin = 32;
  const borderGray = rgb(0.25, 0.25, 0.25);
  const subtleGray = rgb(0.55, 0.55, 0.55);

  // Outer frame
  page.drawRectangle({
    x: margin,
    y: margin,
    width: width - margin * 2,
    height: height - margin * 2,
    borderColor: borderGray,
    borderWidth: 1.5,
  });

  // Inner frame
  page.drawRectangle({
    x: innerMargin,
    y: innerMargin,
    width: width - innerMargin * 2,
    height: height - innerMargin * 2,
    borderColor: borderGray,
    borderWidth: 0.75,
  });

  // Geometric anti-copy tick pattern between outer and inner frames (B/W crisp)
  const step = 12;
  for (let x = margin + 6; x <= width - margin - 6; x += step) {
    page.drawLine({
      start: { x, y: height - margin },
      end: { x: x + 4, y: height - innerMargin },
      thickness: 0.5,
      color: subtleGray,
    });
    page.drawLine({
      start: { x, y: margin },
      end: { x: x + 4, y: innerMargin },
      thickness: 0.5,
      color: subtleGray,
    });
  }
  for (let y = margin + 6; y <= height - margin - 6; y += step) {
    page.drawLine({
      start: { x: margin, y },
      end: { x: innerMargin, y: y + 4 },
      thickness: 0.5,
      color: subtleGray,
    });
    page.drawLine({
      start: { x: width - margin, y },
      end: { x: width - innerMargin, y: y + 4 },
      thickness: 0.5,
      color: subtleGray,
    });
  }

  // Microtext line inside top and bottom borders
  const microUnit = `${uid}  *  PRAMANAM VERIFIED LETTERPAD  *  ${SAMITHI_CONFIG.organizationShortName}  *  `;
  const microRepeat = toWinAnsiSafe(microUnit.repeat(5));
  const microSize = 4.8;
  const maxMicroWidth = width - innerMargin * 2 - 16;

  let clippedMicro = microRepeat;
  while (
    clippedMicro.length > 0 &&
    font.widthOfTextAtSize(clippedMicro, microSize) > maxMicroWidth
  ) {
    clippedMicro = clippedMicro.slice(0, -1);
  }

  page.drawText(clippedMicro, {
    x: innerMargin + 8,
    y: height - innerMargin - 8,
    size: microSize,
    font,
    color: subtleGray,
  });
  page.drawText(clippedMicro, {
    x: innerMargin + 8,
    y: innerMargin + 4,
    size: microSize,
    font,
    color: subtleGray,
  });
}

function drawTextElement(
  page: PDFPage,
  el: LetterpadElement,
  regularFont: PDFFont,
  boldFont: PDFFont
) {
  const rawText = el.text ?? "";
  if (!rawText.trim()) return;

  const fontSize = Math.max(6, el.fontSize ?? 11);
  const lineHeight = fontSize * 1.38;
  const font = el.bold ? boldFont : regularFont;
  const color = hexToRgb(el.color);
  const maxW = Math.max(40, el.width);
  const lines = wrapText(rawText, font, fontSize, maxW);

  const cx = el.x + el.width / 2;
  const cy = A4_HEIGHT - (el.y + el.height / 2);
  const rot = el.rotation || 0;

  let cursorTop = el.y + fontSize;
  for (const line of lines) {
    const lineW = font.widthOfTextAtSize(line, fontSize);
    let lx = el.x;
    if (el.align === "center") {
      lx = el.x + Math.max(0, (el.width - lineW) / 2);
    } else if (el.align === "right") {
      lx = el.x + Math.max(0, el.width - lineW);
    }
    const lyPdf = A4_HEIGHT - cursorTop;
    const anchor = rotatePointAroundCenter(lx, lyPdf, cx, cy, rot);

    page.drawText(line, {
      x: anchor.x,
      y: anchor.y,
      size: fontSize,
      font,
      color,
      rotate: degrees(-rot),
    });

    if (el.underline && line.trim()) {
      const startPt = rotatePointAroundCenter(lx, lyPdf - 3, cx, cy, rot);
      const endPt = rotatePointAroundCenter(lx + lineW, lyPdf - 3, cx, cy, rot);
      page.drawLine({
        start: startPt,
        end: endPt,
        thickness: Math.max(0.8, fontSize * 0.09),
        color,
      });
    }

    cursorTop += lineHeight;
  }
}

function drawShopDetailsElement(
  page: PDFPage,
  el: LetterpadElement,
  shop: ShopLetterpadData,
  defaultDistrict: string,
  regularFont: PDFFont,
  boldFont: PDFFont
) {
  const fontSize = Math.max(7, el.fontSize ?? 10.8);
  const leading = fontSize * 1.48;
  const color = hexToRgb(el.color);
  const cx = el.x + el.width / 2;
  const cy = A4_HEIGHT - (el.y + el.height / 2);
  const rot = el.rotation || 0;

  const colonOffset = Math.min(178, el.width * 0.37);
  const valOffset = colonOffset + 12;
  // Leave comfortable right-side padding inside the element/border
  const valMaxW = Math.max(60, el.width - valOffset - 10);

  const detailRows: Array<[string, string]> = [
    ["Shop / Establishment Name", shop.shop_name],
    ["Owner / Proprietor Name", shop.owner_name],
    ["Address", shop.address],
    ["Ward / Building No", shop.ward],
    ["District", shop.district?.trim() || defaultDistrict],
  ];

  let cursorTop = el.y + fontSize;
  for (const [label, value] of detailRows) {
    const labelPt = rotatePointAroundCenter(el.x, A4_HEIGHT - cursorTop, cx, cy, rot);
    page.drawText(toWinAnsiSafe(label), {
      x: labelPt.x,
      y: labelPt.y,
      size: fontSize,
      font: regularFont,
      color,
      rotate: degrees(-rot),
    });

    const colonPt = rotatePointAroundCenter(el.x + colonOffset, A4_HEIGHT - cursorTop, cx, cy, rot);
    page.drawText(":", {
      x: colonPt.x,
      y: colonPt.y,
      size: fontSize,
      font: regularFont,
      color,
      rotate: degrees(-rot),
    });

    const valLines = wrapText(value, boldFont, fontSize, valMaxW);
    for (let i = 0; i < valLines.length; i++) {
      const valPt = rotatePointAroundCenter(
        el.x + valOffset,
        A4_HEIGHT - (cursorTop + i * leading),
        cx,
        cy,
        rot
      );
      page.drawText(valLines[i], {
        x: valPt.x,
        y: valPt.y,
        size: fontSize,
        font: boldFont,
        color,
        rotate: degrees(-rot),
      });
    }
    cursorTop += Math.max(1, valLines.length) * leading + 4;
  }
}

function drawValidityRowElement(
  page: PDFPage,
  el: LetterpadElement,
  shop: ShopLetterpadData,
  regularFont: PDFFont,
  boldFont: PDFFont
) {
  const fontSize = Math.max(7, el.fontSize ?? 10.8);
  const color = hexToRgb(el.color);
  const cx = el.x + el.width / 2;
  const cy = A4_HEIGHT - (el.y + el.height / 2);
  const rot = el.rotation || 0;

  const baseY = A4_HEIGHT - (el.y + fontSize + 2);
  const validFromDate = formatDateIndian(shop.issue_date);
  const validUntilDate = formatDateIndian(shop.valid_until);
  const halfW = el.width / 2;
  const lineLen = Math.max(70, Math.min(145, halfW - 82));

  // Left: Valid From
  const fromLblPt = rotatePointAroundCenter(el.x, baseY, cx, cy, rot);
  page.drawText("Valid From :", {
    x: fromLblPt.x,
    y: fromLblPt.y,
    size: fontSize,
    font: regularFont,
    color,
    rotate: degrees(-rot),
  });
  const fromStartX = el.x + 68;
  const fromEndX = fromStartX + lineLen;
  page.drawLine({
    start: rotatePointAroundCenter(fromStartX, baseY - 3, cx, cy, rot),
    end: rotatePointAroundCenter(fromEndX, baseY - 3, cx, cy, rot),
    thickness: 0.9,
    color,
  });
  const fromDateW = boldFont.widthOfTextAtSize(validFromDate, fontSize);
  const fromDatePt = rotatePointAroundCenter(
    fromStartX + (lineLen - fromDateW) / 2,
    baseY + 1,
    cx,
    cy,
    rot
  );
  page.drawText(validFromDate, {
    x: fromDatePt.x,
    y: fromDatePt.y,
    size: fontSize,
    font: boldFont,
    color,
    rotate: degrees(-rot),
  });

  // Right: Valid Until
  const untilBaseX = el.x + Math.max(210, halfW);
  const untilLblPt = rotatePointAroundCenter(untilBaseX, baseY, cx, cy, rot);
  page.drawText("Valid Until :", {
    x: untilLblPt.x,
    y: untilLblPt.y,
    size: fontSize,
    font: regularFont,
    color,
    rotate: degrees(-rot),
  });
  const untilStartX = untilBaseX + 66;
  const untilEndX = untilStartX + lineLen;
  page.drawLine({
    start: rotatePointAroundCenter(untilStartX, baseY - 3, cx, cy, rot),
    end: rotatePointAroundCenter(untilEndX, baseY - 3, cx, cy, rot),
    thickness: 0.9,
    color,
  });
  const untilDateW = boldFont.widthOfTextAtSize(validUntilDate, fontSize);
  const untilDatePt = rotatePointAroundCenter(
    untilStartX + (lineLen - untilDateW) / 2,
    baseY + 1,
    cx,
    cy,
    rot
  );
  page.drawText(validUntilDate, {
    x: untilDatePt.x,
    y: untilDatePt.y,
    size: fontSize,
    font: boldFont,
    color,
    rotate: degrees(-rot),
  });
}

async function drawQrBlockElement(
  pdfDoc: PDFDocument,
  page: PDFPage,
  el: LetterpadElement,
  shop: ShopLetterpadData,
  regularFont: PDFFont,
  monoFont: PDFFont
) {
  const siteUrl = getPublicSiteUrl();
  const verifyUrl = `${siteUrl}/verify/${shop.uid}`;
  const shortUrlText = `${siteUrl.replace(/^https?:\/\//, "")}/verify/${shop.uid}`;

  const qrDataUrl = await QRCode.toDataURL(verifyUrl, {
    errorCorrectionLevel: "H",
    margin: 1,
    width: 360,
    color: { dark: "#000000", light: "#FFFFFF" },
  });
  const qrImage = await pdfDoc.embedPng(dataUrlToUint8Array(qrDataUrl));

  const cx = el.x + el.width / 2;
  const cy = A4_HEIGHT - (el.y + el.height / 2);
  const rot = el.rotation || 0;

  const qrSize = Math.max(48, Math.min(el.width, el.height - 34));
  const qrX = el.x + (el.width - qrSize) / 2;
  const qrYTop = el.y;
  const qrBlPdf = rotatePointAroundCenter(qrX, A4_HEIGHT - (qrYTop + qrSize), cx, cy, rot);

  page.drawImage(qrImage, {
    x: qrBlPdf.x,
    y: qrBlPdf.y,
    width: qrSize,
    height: qrSize,
    rotate: degrees(-rot),
  });

  const uidSize = Math.max(7, el.fontSize ?? 10);
  const uidW = monoFont.widthOfTextAtSize(shop.uid, uidSize);
  const uidY = A4_HEIGHT - (qrYTop + qrSize + 14);
  const uidPt = rotatePointAroundCenter(cx - uidW / 2, uidY, cx, cy, rot);
  page.drawText(shop.uid, {
    x: uidPt.x,
    y: uidPt.y,
    size: uidSize,
    font: monoFont,
    color: hexToRgb(el.color),
    rotate: degrees(-rot),
  });

  const urlSize = Math.max(6, uidSize - 2.8);
  const urlLines = wrapText(shortUrlText, regularFont, urlSize, Math.max(120, el.width + 24));
  let urlY = uidY - 11;
  for (const line of urlLines.slice(0, 2)) {
    const lw = regularFont.widthOfTextAtSize(line, urlSize);
    const urlPt = rotatePointAroundCenter(cx - lw / 2, urlY, cx, cy, rot);
    page.drawText(line, {
      x: urlPt.x,
      y: urlPt.y,
      size: urlSize,
      font: regularFont,
      color: rgb(0.32, 0.35, 0.4),
      rotate: degrees(-rot),
    });
    urlY -= 8.5;
  }
}

export async function fetchLetterpadSettings(): Promise<LetterpadSettings> {
  return getCachedOrFetch(
    "letterpad_settings",
    async () => {
      try {
        const supabase = createClient();
        const { data, error } = await supabase
          .from("letterpad_settings")
          .select(
            "phones, contact_line, heading, opening_line, closing_paragraph, pcb_consent_line, default_district, signatory_label, layout_json"
          )
          .eq("id", 1)
          .maybeSingle();

        if (error || !data) {
          return DEFAULT_LETTERPAD_SETTINGS;
        }

        return {
          phones: data.phones || DEFAULT_LETTERPAD_SETTINGS.phones,
          contact_line: data.contact_line || DEFAULT_LETTERPAD_SETTINGS.contact_line,
          heading: data.heading || DEFAULT_LETTERPAD_SETTINGS.heading,
          opening_line: data.opening_line || DEFAULT_LETTERPAD_SETTINGS.opening_line,
          closing_paragraph:
            data.closing_paragraph || DEFAULT_LETTERPAD_SETTINGS.closing_paragraph,
          pcb_consent_line: data.pcb_consent_line || DEFAULT_LETTERPAD_SETTINGS.pcb_consent_line,
          default_district: data.default_district || DEFAULT_LETTERPAD_SETTINGS.default_district,
          signatory_label: data.signatory_label || DEFAULT_LETTERPAD_SETTINGS.signatory_label,
          layout_json: (data.layout_json as LetterpadLayoutConfig | null) ?? null,
        };
      } catch {
        return DEFAULT_LETTERPAD_SETTINGS;
      }
    },
    5 * 60_000
  );
}

export async function generateShopLetterpadPdf(
  shop: ShopLetterpadData,
  templateOverrides?: Partial<LetterpadSettings>
): Promise<Uint8Array> {
  if (shop.status === "revoked" || shop.computed_status === "revoked") {
    throw new Error("Cannot generate letterpad PDF for a revoked certificate.");
  }

  const tpl: LetterpadSettings = {
    ...DEFAULT_LETTERPAD_SETTINGS,
    ...templateOverrides,
  };
  const layout = resolveLetterpadLayout(tpl);

  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(`${SAMITHI_CONFIG.organizationName} Letterpad - ${shop.uid}`);
  pdfDoc.setAuthor(SAMITHI_CONFIG.organizationName);
  pdfDoc.setSubject(`Official Waste Clearance Letterpad ${shop.uid}`);

  const page = pdfDoc.addPage([A4_WIDTH, A4_HEIGHT]);
  const { width, height } = page.getSize();

  const regularFont = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const monoFont = await pdfDoc.embedFont(StandardFonts.CourierBold);

  if (layout.showAntiCopyBorder) {
    drawAntiCopyBorderAndMicrotext(page, width, height, shop.uid, regularFont);
  }

  // Preload all visible image assets in parallel
  const imageMap = new Map<string, PDFImage | null>();
  await Promise.all(
    layout.items
      .filter((el) => el.visible && el.kind === "image" && el.src)
      .map(async (el) => {
        const img = await fetchEmbeddedImage(pdfDoc, el.src);
        imageMap.set(el.id, img);
      })
  );

  for (const el of layout.items) {
    if (!el.visible) continue;

    if (el.kind === "image") {
      const img = imageMap.get(el.id);
      if (img) {
        const cx = el.x + el.width / 2;
        const cy = A4_HEIGHT - (el.y + el.height / 2);
        const rot = el.rotation || 0;
        const blPt = rotatePointAroundCenter(el.x, A4_HEIGHT - (el.y + el.height), cx, cy, rot);
        page.drawImage(img, {
          x: blPt.x,
          y: blPt.y,
          width: el.width,
          height: el.height,
          rotate: degrees(-rot),
        });
      }
    } else if (el.kind === "divider") {
      const cx = el.x + el.width / 2;
      const cy = A4_HEIGHT - (el.y + el.height / 2);
      const rot = el.rotation || 0;
      const lineY = A4_HEIGHT - (el.y + el.height / 2);
      page.drawLine({
        start: rotatePointAroundCenter(el.x, lineY, cx, cy, rot),
        end: rotatePointAroundCenter(el.x + el.width, lineY, cx, cy, rot),
        thickness: Math.max(0.5, el.thickness ?? 2.2),
        color: hexToRgb(el.color),
      });
    } else if (el.kind === "text") {
      drawTextElement(page, el, regularFont, boldFont);
    } else if (el.kind === "shop_details") {
      drawShopDetailsElement(page, el, shop, tpl.default_district, regularFont, boldFont);
    } else if (el.kind === "validity_row") {
      drawValidityRowElement(page, el, shop, regularFont, boldFont);
    } else if (el.kind === "qr_block") {
      await drawQrBlockElement(pdfDoc, page, el, shop, regularFont, monoFont);
    }
  }

  // Expired overlay banner if downloaded while expired
  if (shop.computed_status === "expired") {
    const bannerW = 360;
    const bannerH = 22;
    const bx = (width - bannerW) / 2;
    const by = height - 42;
    page.drawRectangle({
      x: bx,
      y: by,
      width: bannerW,
      height: bannerH,
      borderColor: rgb(0.57, 0.25, 0.05),
      borderWidth: 1,
      color: rgb(1, 0.96, 0.88),
    });
    const warnText = "NOTICE: THIS CERTIFICATE IS CURRENTLY EXPIRED - RENEWAL REQUIRED";
    const warnW = boldFont.widthOfTextAtSize(warnText, 8.2);
    page.drawText(warnText, {
      x: (width - warnW) / 2,
      y: by + 7,
      size: 8.2,
      font: boldFont,
      color: rgb(0.57, 0.25, 0.05),
    });
  }

  return pdfDoc.save();
}
