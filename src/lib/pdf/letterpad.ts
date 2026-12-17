import {
  PDFDocument,
  PageSizes,
  StandardFonts,
  rgb,
  type PDFFont,
  type PDFImage,
  type PDFPage,
} from "pdf-lib";
import QRCode from "qrcode";
import { SAMATHI_CONFIG, DEFAULT_LETTERPAD_SETTINGS, getPublicSiteUrl } from "@/config/samathi";
import { formatDateIndian } from "@/lib/domain/status";
import { createClient } from "@/lib/supabase/client";
import type { LetterpadSettings, ShopWithStatus } from "@/types/database";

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
    const words = para.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push("");
      continue;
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

export async function fetchEmbeddedImage(
  pdfDoc: PDFDocument,
  publicPath: string | null
): Promise<PDFImage | null> {
  if (!publicPath) return null;
  try {
    const resp = await fetch(publicPath);
    if (!resp.ok) return null;
    const bytes = await resp.arrayBuffer();
    const isPng = publicPath.toLowerCase().endsWith(".png");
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
  const margin = 18;
  const innerMargin = 24;
  const borderGray = rgb(0.28, 0.28, 0.28);
  const subtleGray = rgb(0.55, 0.55, 0.55);

  page.drawRectangle({
    x: margin,
    y: margin,
    width: width - margin * 2,
    height: height - margin * 2,
    borderColor: borderGray,
    borderWidth: 1.25,
  });

  page.drawRectangle({
    x: innerMargin,
    y: innerMargin,
    width: width - innerMargin * 2,
    height: height - innerMargin * 2,
    borderColor: borderGray,
    borderWidth: 0.65,
  });

  const step = 12;
  for (let x = margin + 6; x <= width - margin - 6; x += step) {
    page.drawLine({
      start: { x, y: height - margin },
      end: { x: x + 4, y: height - innerMargin },
      thickness: 0.45,
      color: subtleGray,
    });
    page.drawLine({
      start: { x, y: margin },
      end: { x: x + 4, y: innerMargin },
      thickness: 0.45,
      color: subtleGray,
    });
  }
  for (let y = margin + 6; y <= height - margin - 6; y += step) {
    page.drawLine({
      start: { x: margin, y },
      end: { x: innerMargin, y: y + 4 },
      thickness: 0.45,
      color: subtleGray,
    });
    page.drawLine({
      start: { x: width - margin, y },
      end: { x: width - innerMargin, y: y + 4 },
      thickness: 0.45,
      color: subtleGray,
    });
  }

  const microUnit = `${uid}  *  OFFICIAL VERIFIED LETTERPAD  *  ${SAMATHI_CONFIG.organizationShortName}  *  `;
  const microRepeat = toWinAnsiSafe(microUnit.repeat(5));
  const microSize = 4.6;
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

function drawVectorSealPlaceholder(
  page: PDFPage,
  centerX: number,
  centerY: number,
  boldFont: PDFFont
) {
  const dark = rgb(0.12, 0.16, 0.22);
  page.drawCircle({
    x: centerX,
    y: centerY,
    size: 38,
    borderColor: dark,
    borderWidth: 1.5,
  });
  page.drawCircle({
    x: centerX,
    y: centerY,
    size: 31,
    borderColor: dark,
    borderWidth: 0.75,
  });
  const text = "HWMS";
  const tw = boldFont.widthOfTextAtSize(text, 10);
  page.drawText(text, {
    x: centerX - tw / 2,
    y: centerY - 3.5,
    size: 10,
    font: boldFont,
    color: dark,
  });
}

function drawParagraphBlock(
  page: PDFPage,
  text: string,
  x: number,
  startY: number,
  maxWidth: number,
  font: PDFFont,
  fontSize: number,
  lineHeight: number,
  color: ReturnType<typeof rgb>
): number {
  let y = startY;
  const lines = wrapText(text, font, fontSize, maxWidth);
  for (const line of lines) {
    page.drawText(line, {
      x,
      y,
      size: fontSize,
      font,
      color,
    });
    y -= lineHeight;
  }
  return y;
}

export async function fetchLetterpadSettings(): Promise<LetterpadSettings> {
  try {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("letterpad_settings")
      .select(
        "phones, heading, opening_line, closing_paragraph, pcb_consent_line, default_district, signatory_label"
      )
      .eq("id", 1)
      .maybeSingle();

    if (error || !data) {
      return DEFAULT_LETTERPAD_SETTINGS;
    }

    return {
      phones: data.phones || DEFAULT_LETTERPAD_SETTINGS.phones,
      heading: data.heading || DEFAULT_LETTERPAD_SETTINGS.heading,
      opening_line: data.opening_line || DEFAULT_LETTERPAD_SETTINGS.opening_line,
      closing_paragraph: data.closing_paragraph || DEFAULT_LETTERPAD_SETTINGS.closing_paragraph,
      pcb_consent_line: data.pcb_consent_line || DEFAULT_LETTERPAD_SETTINGS.pcb_consent_line,
      default_district: data.default_district || DEFAULT_LETTERPAD_SETTINGS.default_district,
      signatory_label: data.signatory_label || DEFAULT_LETTERPAD_SETTINGS.signatory_label,
    };
  } catch {
    return DEFAULT_LETTERPAD_SETTINGS;
  }
}

export async function generateShopLetterpadPdf(
  shop: ShopWithStatus,
  templateOverrides?: Partial<LetterpadSettings>
): Promise<Uint8Array> {
  if (shop.status === "revoked" || shop.computed_status === "revoked") {
    throw new Error("Cannot generate letterpad PDF for a revoked certificate.");
  }

  const tpl: LetterpadSettings = {
    ...DEFAULT_LETTERPAD_SETTINGS,
    ...templateOverrides,
  };

  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(`${SAMATHI_CONFIG.organizationName} Letterpad - ${shop.uid}`);
  pdfDoc.setAuthor(SAMATHI_CONFIG.organizationName);
  pdfDoc.setSubject(`Official Waste Clearance Letterpad ${shop.uid}`);

  const page = pdfDoc.addPage(PageSizes.A4);
  const { width, height } = page.getSize();

  const regularFont = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const monoFont = await pdfDoc.embedFont(StandardFonts.CourierBold);

  const black = rgb(0.06, 0.06, 0.07);
  const muted = rgb(0.32, 0.35, 0.4);
  const navy = rgb(0.03, 0.14, 0.48);

  drawAntiCopyBorderAndMicrotext(page, width, height, shop.uid, regularFont);

  const contentLeft = 56;
  const contentWidth = width - contentLeft * 2;

  // Fetch letterhead assets in parallel
  const [logoImg, titleMlImg, stampImg] = await Promise.all([
    fetchEmbeddedImage(pdfDoc, SAMATHI_CONFIG.logoPublicPath),
    fetchEmbeddedImage(pdfDoc, SAMATHI_CONFIG.letterpadTitleImagePath),
    fetchEmbeddedImage(pdfDoc, SAMATHI_CONFIG.letterpadStampImagePath),
  ]);

  // 1. Official Header: Left Samathi Logo + Right Malayalam Title & Phone Numbers
  const logoSize = 104;
  const logoY = height - 148;
  if (logoImg) {
    page.drawImage(logoImg, {
      x: contentLeft,
      y: logoY,
      width: logoSize,
      height: logoSize,
    });
  } else {
    drawVectorSealPlaceholder(page, contentLeft + logoSize / 2, logoY + logoSize / 2, boldFont);
  }

  const rightColX = contentLeft + logoSize + 14;
  const rightColW = width - contentLeft - rightColX;

  if (titleMlImg) {
    const titleW = Math.min(345, rightColW);
    const titleH = (titleW * titleMlImg.height) / titleMlImg.width;
    page.drawImage(titleMlImg, {
      x: rightColX + (rightColW - titleW) / 2,
      y: logoY + logoSize - titleH + 6,
      width: titleW,
      height: titleH,
    });
  } else {
    const fallbackTitle = toWinAnsiSafe(SAMATHI_CONFIG.organizationName.toUpperCase());
    const fw = boldFont.widthOfTextAtSize(fallbackTitle, 15);
    page.drawText(fallbackTitle, {
      x: rightColX + Math.max(0, (rightColW - fw) / 2),
      y: height - 86,
      size: 15,
      font: boldFont,
      color: navy,
    });
  }

  const phonesText = toWinAnsiSafe(tpl.phones);
  const phonesW = boldFont.widthOfTextAtSize(phonesText, 11);
  page.drawText(phonesText, {
    x: rightColX + Math.max(0, (rightColW - phonesW) / 2),
    y: height - 166,
    size: 11,
    font: boldFont,
    color: black,
  });

  // Navy Divider Bar
  const dividerY = height - 188;
  page.drawLine({
    start: { x: contentLeft, y: dividerY },
    end: { x: width - contentLeft, y: dividerY },
    thickness: 2.2,
    color: navy,
  });

  // 2. Centered Underlined Heading
  let y = dividerY - 46;
  const heading = toWinAnsiSafe(tpl.heading);
  const headingSize = 14;
  const headingW = boldFont.widthOfTextAtSize(heading, headingSize);
  const headingX = (width - headingW) / 2;
  page.drawText(heading, {
    x: headingX,
    y,
    size: headingSize,
    font: boldFont,
    color: black,
  });
  page.drawLine({
    start: { x: headingX, y: y - 3 },
    end: { x: headingX + headingW, y: y - 3 },
    thickness: 1.3,
    color: black,
  });

  // Expired notice if downloaded while expired
  if (shop.computed_status === "expired") {
    y -= 28;
    page.drawRectangle({
      x: contentLeft,
      y: y - 6,
      width: contentWidth,
      height: 20,
      borderColor: black,
      borderWidth: 1,
      color: rgb(0.93, 0.93, 0.93),
    });
    const warnText = "NOTICE: THIS CERTIFICATE IS CURRENTLY EXPIRED - RENEWAL REQUIRED";
    const warnW = boldFont.widthOfTextAtSize(warnText, 8.5);
    page.drawText(warnText, {
      x: (width - warnW) / 2,
      y,
      size: 8.5,
      font: boldFont,
      color: black,
    });
    y -= 28;
  } else {
    y -= 36;
  }

  // 3. Opening Confirmation Line
  const bodySize = 10.8;
  const bodyLeading = 16;
  y = drawParagraphBlock(
    page,
    tpl.opening_line,
    contentLeft,
    y,
    contentWidth,
    regularFont,
    bodySize,
    bodyLeading,
    black
  );
  y -= 6;

  // 4. Colon-Aligned Shop Details
  const detailRows: Array<[string, string]> = [
    ["Shop / Establishment Name", shop.shop_name],
    ["Owner / Proprietor Name", shop.owner_name],
    ["Address", shop.address],
    ["Place / Junction", shop.ward],
    ["District", tpl.default_district],
  ];

  const colonX = contentLeft + 178;
  const valX = colonX + 12;
  const valMaxW = width - contentLeft - valX;

  for (const [label, value] of detailRows) {
    page.drawText(toWinAnsiSafe(label), {
      x: contentLeft,
      y,
      size: bodySize,
      font: regularFont,
      color: black,
    });
    page.drawText(":", {
      x: colonX,
      y,
      size: bodySize,
      font: regularFont,
      color: black,
    });

    const valLines = wrapText(value, boldFont, bodySize, valMaxW);
    for (let i = 0; i < valLines.length; i++) {
      page.drawText(valLines[i], {
        x: valX,
        y: y - i * bodyLeading,
        size: bodySize,
        font: boldFont,
        color: black,
      });
    }
    y -= Math.max(1, valLines.length) * bodyLeading + 4;
  }

  y -= 6;

  // 5. Closing Clearance Paragraph & PCB Consent Line
  y = drawParagraphBlock(
    page,
    tpl.closing_paragraph,
    contentLeft,
    y,
    contentWidth,
    regularFont,
    bodySize,
    bodyLeading,
    black
  );
  y -= 4;

  y = drawParagraphBlock(
    page,
    tpl.pcb_consent_line,
    contentLeft,
    y,
    contentWidth,
    regularFont,
    bodySize,
    bodyLeading,
    black
  );

  // 6. Valid From / Valid Until Row with Underlines
  y -= 34;
  const validFromDate = formatDateIndian(shop.issue_date);
  const validUntilDate = formatDateIndian(shop.valid_until);

  // Left: Valid From
  page.drawText("Valid From :", {
    x: contentLeft,
    y,
    size: bodySize,
    font: regularFont,
    color: black,
  });
  const fromLineStart = contentLeft + 68;
  const fromLineEnd = fromLineStart + 145;
  page.drawLine({
    start: { x: fromLineStart, y: y - 3 },
    end: { x: fromLineEnd, y: y - 3 },
    thickness: 0.9,
    color: black,
  });
  const fromDateW = boldFont.widthOfTextAtSize(validFromDate, bodySize);
  page.drawText(validFromDate, {
    x: fromLineStart + (fromLineEnd - fromLineStart - fromDateW) / 2,
    y: y + 1,
    size: bodySize,
    font: boldFont,
    color: black,
  });

  // Right: Valid Until
  const untilLabelX = contentLeft + 240;
  page.drawText("Valid Until :", {
    x: untilLabelX,
    y,
    size: bodySize,
    font: regularFont,
    color: black,
  });
  const untilLineStart = untilLabelX + 66;
  const untilLineEnd = untilLineStart + 145;
  page.drawLine({
    start: { x: untilLineStart, y: y - 3 },
    end: { x: untilLineEnd, y: y - 3 },
    thickness: 0.9,
    color: black,
  });
  const untilDateW = boldFont.widthOfTextAtSize(validUntilDate, bodySize);
  page.drawText(validUntilDate, {
    x: untilLineStart + (untilLineEnd - untilLineStart - untilDateW) / 2,
    y: y + 1,
    size: bodySize,
    font: boldFont,
    color: black,
  });

  // 7. Bottom Footer: Official Purple Stamp + FOR SECRETARY (Left) & QR + UID + URL (Right)
  const footerBottom = 64;

  // Left: Official Samathi Stamp + FOR SECRETARY
  if (stampImg) {
    const stampW = 248;
    const stampH = (stampW * stampImg.height) / stampImg.width;
    page.drawImage(stampImg, {
      x: contentLeft,
      y: footerBottom + 36,
      width: stampW,
      height: stampH,
    });
  } else {
    drawVectorSealPlaceholder(page, contentLeft + 46, footerBottom + 78, boldFont);
  }

  page.drawText(toWinAnsiSafe(tpl.signatory_label), {
    x: contentLeft,
    y: footerBottom + 10,
    size: 10.5,
    font: regularFont,
    color: black,
  });

  // Right: QR Code + Reference ID + Short URL
  const siteUrl = getPublicSiteUrl();
  const verifyUrl = `${siteUrl}/verify/${shop.uid}`;
  const shortUrlText = `${siteUrl.replace(/^https?:\/\//, "")}/verify/${shop.uid}`;

  const qrDataUrl = await QRCode.toDataURL(verifyUrl, {
    errorCorrectionLevel: "H",
    margin: 1,
    width: 360,
    color: {
      dark: "#000000",
      light: "#FFFFFF",
    },
  });
  const qrImageBytes = dataUrlToUint8Array(qrDataUrl);
  const qrImage = await pdfDoc.embedPng(qrImageBytes);

  const qrSize = 112;
  const qrX = width - contentLeft - qrSize - 10;
  const qrY = footerBottom + 36;
  page.drawImage(qrImage, {
    x: qrX,
    y: qrY,
    width: qrSize,
    height: qrSize,
  });

  const qrCenterX = qrX + qrSize / 2;
  const uidW = monoFont.widthOfTextAtSize(shop.uid, 10);
  page.drawText(shop.uid, {
    x: qrCenterX - uidW / 2,
    y: footerBottom + 20,
    size: 10,
    font: monoFont,
    color: black,
  });

  const urlLines = wrapText(shortUrlText, regularFont, 7.2, 160);
  let urlY = footerBottom + 9;
  for (const line of urlLines.slice(0, 2)) {
    const lw = regularFont.widthOfTextAtSize(line, 7.2);
    page.drawText(line, {
      x: qrCenterX - lw / 2,
      y: urlY,
      size: 7.2,
      font: regularFont,
      color: muted,
    });
    urlY -= 8.5;
  }

  return pdfDoc.save();
}
