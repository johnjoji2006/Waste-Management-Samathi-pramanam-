import { PDFDocument, PageSizes, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import QRCode from "qrcode";
import { SAMATHI_CONFIG, getPublicSiteUrl } from "@/config/samathi";
import { formatDateIndian } from "@/lib/domain/status";
import type { ShopWithStatus } from "@/types/database";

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
  const microUnit = `${uid}  *  PRAMANAM VERIFIED LETTERPAD  *  ${SAMATHI_CONFIG.organizationShortName}  *  `;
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
    size: 24,
    borderColor: dark,
    borderWidth: 1.5,
  });
  page.drawCircle({
    x: centerX,
    y: centerY,
    size: 19,
    borderColor: dark,
    borderWidth: 0.75,
  });
  const text = "HWMS";
  const tw = boldFont.widthOfTextAtSize(text, 8.5);
  page.drawText(text, {
    x: centerX - tw / 2,
    y: centerY - 3,
    size: 8.5,
    font: boldFont,
    color: dark,
  });
}

export async function generateShopLetterpadPdf(shop: ShopWithStatus): Promise<Uint8Array> {
  if (shop.status === "revoked" || shop.computed_status === "revoked") {
    throw new Error("Cannot generate letterpad PDF for a revoked certificate.");
  }

  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(`${SAMATHI_CONFIG.appName} Letterpad - ${shop.uid}`);
  pdfDoc.setAuthor(SAMATHI_CONFIG.organizationName);
  pdfDoc.setSubject(`Shop Clearance Certificate ${shop.uid}`);

  const page = pdfDoc.addPage(PageSizes.A4);
  const { width, height } = page.getSize();

  const regularFont = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const monoFont = await pdfDoc.embedFont(StandardFonts.CourierBold);

  const black = rgb(0.05, 0.05, 0.05);
  const muted = rgb(0.32, 0.35, 0.4);
  const borderColor = rgb(0.2, 0.2, 0.2);
  const boxFill = rgb(0.96, 0.97, 0.97);

  drawAntiCopyBorderAndMicrotext(page, width, height, shop.uid, regularFont);

  const contentLeft = 52;
  const contentWidth = width - contentLeft * 2;
  let y = height - 68;

  // Header: Logo slot + Organization letterhead
  let logoDrawn = false;
  if (SAMATHI_CONFIG.logoPublicPath) {
    try {
      const resp = await fetch(SAMATHI_CONFIG.logoPublicPath);
      if (resp.ok) {
        const bytes = await resp.arrayBuffer();
        const isPng = SAMATHI_CONFIG.logoPublicPath.toLowerCase().endsWith(".png");
        const img = isPng ? await pdfDoc.embedPng(bytes) : await pdfDoc.embedJpg(bytes);
        page.drawImage(img, {
          x: contentLeft,
          y: y - 34,
          width: 48,
          height: 48,
        });
        logoDrawn = true;
      }
    } catch {
      logoDrawn = false;
    }
  }
  if (!logoDrawn) {
    drawVectorSealPlaceholder(page, contentLeft + 24, y - 10, boldFont);
  }

  const headerTextX = contentLeft + 62;
  page.drawText(toWinAnsiSafe(SAMATHI_CONFIG.organizationName.toUpperCase()), {
    x: headerTextX,
    y: y + 4,
    size: 14,
    font: boldFont,
    color: black,
  });

  page.drawText(toWinAnsiSafe(SAMATHI_CONFIG.registrationLine), {
    x: headerTextX,
    y: y - 11,
    size: 8.5,
    font: regularFont,
    color: muted,
  });

  page.drawText(toWinAnsiSafe(SAMATHI_CONFIG.addressLine), {
    x: headerTextX,
    y: y - 23,
    size: 8,
    font: regularFont,
    color: muted,
  });

  page.drawText(toWinAnsiSafe(SAMATHI_CONFIG.contactLine), {
    x: headerTextX,
    y: y - 34,
    size: 8,
    font: regularFont,
    color: muted,
  });

  y -= 48;
  page.drawLine({
    start: { x: contentLeft, y },
    end: { x: width - contentLeft, y },
    thickness: 1.5,
    color: black,
  });

  // Document Title Banner
  y -= 26;
  const titleText = toWinAnsiSafe(SAMATHI_CONFIG.documentTitle);
  const titleWidth = boldFont.widthOfTextAtSize(titleText, 11);
  page.drawText(titleText, {
    x: Math.max(contentLeft, (width - titleWidth) / 2),
    y,
    size: 11,
    font: boldFont,
    color: black,
  });

  y -= 14;
  const subTitle = toWinAnsiSafe(SAMATHI_CONFIG.documentSubtitle);
  const subWidth = regularFont.widthOfTextAtSize(subTitle, 8.5);
  page.drawText(subTitle, {
    x: Math.max(contentLeft, (width - subWidth) / 2),
    y,
    size: 8.5,
    font: regularFont,
    color: muted,
  });

  // Expired warning banner inside document if expired at print time
  if (shop.computed_status === "expired") {
    y -= 22;
    page.drawRectangle({
      x: contentLeft,
      y: y - 6,
      width: contentWidth,
      height: 20,
      borderColor: black,
      borderWidth: 1,
      color: rgb(0.92, 0.92, 0.92),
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
  }

  // Reference ID strip
  y -= 30;
  page.drawRectangle({
    x: contentLeft,
    y: y - 8,
    width: contentWidth,
    height: 26,
    color: boxFill,
    borderColor,
    borderWidth: 1,
  });
  page.drawText("REFERENCE ID:", {
    x: contentLeft + 10,
    y: y + 1,
    size: 9,
    font: boldFont,
    color: muted,
  });
  page.drawText(toWinAnsiSafe(shop.uid), {
    x: contentLeft + 92,
    y: y,
    size: 12,
    font: monoFont,
    color: black,
  });

  const validLabel = `VALID UNTIL: ${formatDateIndian(shop.valid_until)}`;
  const validW = boldFont.widthOfTextAtSize(validLabel, 9.5);
  page.drawText(validLabel, {
    x: width - contentLeft - validW - 10,
    y: y + 1,
    size: 9.5,
    font: boldFont,
    color: black,
  });

  // Shop Details Box
  y -= 28;
  const detailRows: Array<[string, string]> = [
    ["Shop / Establishment Name", shop.shop_name],
    ["Owner / Proprietor", shop.owner_name],
    ["Ward / Panchayat", shop.ward],
    ["Address", shop.address],
    ["Contact Phone", shop.phone || "Not Provided"],
    ["Issue Date", formatDateIndian(shop.issue_date)],
    ["Valid Until", formatDateIndian(shop.valid_until)],
  ];

  // Calculate height dynamically based on wrapped address
  let totalDetailHeight = 16;
  const wrappedRows = detailRows.map(([label, val]) => {
    const lines = wrapText(val, boldFont, 10, contentWidth - 165);
    totalDetailHeight += Math.max(1, lines.length) * 14 + 6;
    return { label, lines };
  });

  page.drawRectangle({
    x: contentLeft,
    y: y - totalDetailHeight,
    width: contentWidth,
    height: totalDetailHeight,
    borderColor,
    borderWidth: 1,
  });

  let rowY = y - 18;
  for (const row of wrappedRows) {
    page.drawText(toWinAnsiSafe(row.label), {
      x: contentLeft + 12,
      y: rowY,
      size: 9,
      font: regularFont,
      color: muted,
    });
    for (let i = 0; i < row.lines.length; i++) {
      page.drawText(row.lines[i], {
        x: contentLeft + 155,
        y: rowY - i * 13,
        size: 10,
        font: boldFont,
        color: black,
      });
    }
    rowY -= Math.max(1, row.lines.length) * 14 + 6;
  }

  y = y - totalDetailHeight - 22;

  // Legal / Clearance Text
  page.drawText("CLEARANCE & TERMS", {
    x: contentLeft,
    y,
    size: 9,
    font: boldFont,
    color: black,
  });
  y -= 14;

  for (const para of SAMATHI_CONFIG.legalClearanceParagraphs) {
    const lines = wrapText(para, regularFont, 8.8, contentWidth);
    for (const line of lines) {
      page.drawText(line, {
        x: contentLeft,
        y,
        size: 8.8,
        font: regularFont,
        color: black,
      });
      y -= 12;
    }
    y -= 4;
  }

  // Bottom Verification QR Box (left) + Physical Stamp & Signature Box (right)
  const bottomBoxTop = Math.min(y - 10, 225);
  const bottomBoxBottom = 56;
  const boxHeight = Math.max(130, bottomBoxTop - bottomBoxBottom);
  const qrBoxWidth = 225;
  const stampBoxX = contentLeft + qrBoxWidth + 16;
  const stampBoxWidth = contentWidth - qrBoxWidth - 16;

  // Generate QR code PNG client-side
  const siteUrl = getPublicSiteUrl();
  const verifyUrl = `${siteUrl}/verify/${shop.uid}`;
  const shortUrlText = `${siteUrl.replace(/^https?:\/\//, "")}/verify/${shop.uid}`;

  const qrDataUrl = await QRCode.toDataURL(verifyUrl, {
    errorCorrectionLevel: "H",
    margin: 1,
    width: 320,
    color: {
      dark: "#000000",
      light: "#FFFFFF",
    },
  });
  const qrImageBytes = await fetch(qrDataUrl).then((res) => res.arrayBuffer());
  const qrImage = await pdfDoc.embedPng(qrImageBytes);

  // QR Container
  page.drawRectangle({
    x: contentLeft,
    y: bottomBoxBottom,
    width: qrBoxWidth,
    height: boxHeight,
    borderColor,
    borderWidth: 1,
  });

  const qrSize = 86;
  page.drawImage(qrImage, {
    x: contentLeft + (qrBoxWidth - qrSize) / 2,
    y: bottomBoxBottom + boxHeight - qrSize - 10,
    width: qrSize,
    height: qrSize,
  });

  const scanLabel = "SCAN TO VERIFY LIVE STATUS";
  const scanLabelW = boldFont.widthOfTextAtSize(scanLabel, 7.5);
  page.drawText(scanLabel, {
    x: contentLeft + (qrBoxWidth - scanLabelW) / 2,
    y: bottomBoxBottom + 32,
    size: 7.5,
    font: boldFont,
    color: black,
  });

  const uidW = monoFont.widthOfTextAtSize(shop.uid, 9.5);
  page.drawText(shop.uid, {
    x: contentLeft + (qrBoxWidth - uidW) / 2,
    y: bottomBoxBottom + 20,
    size: 9.5,
    font: monoFont,
    color: black,
  });

  const shortLines = wrapText(shortUrlText, regularFont, 6.8, qrBoxWidth - 12);
  let shortY = bottomBoxBottom + 10;
  for (const line of shortLines.slice(0, 2)) {
    const lw = regularFont.widthOfTextAtSize(line, 6.8);
    page.drawText(line, {
      x: contentLeft + (qrBoxWidth - lw) / 2,
      y: shortY,
      size: 6.8,
      font: regularFont,
      color: muted,
    });
    shortY -= 8;
  }

  // Physical Stamp & Signature Container
  page.drawRectangle({
    x: stampBoxX,
    y: bottomBoxBottom,
    width: stampBoxWidth,
    height: boxHeight,
    borderColor,
    borderWidth: 1,
  });

  page.drawText("FOR OFFICIAL OFFICE USE ONLY", {
    x: stampBoxX + 12,
    y: bottomBoxBottom + boxHeight - 16,
    size: 7.5,
    font: boldFont,
    color: muted,
  });

  page.drawLine({
    start: { x: stampBoxX + 16, y: bottomBoxBottom + 28 },
    end: { x: stampBoxX + stampBoxWidth - 16, y: bottomBoxBottom + 28 },
    thickness: 0.75,
    color: borderColor,
  });

  const stampText = toWinAnsiSafe(SAMATHI_CONFIG.stampLabel);
  const stampLines = wrapText(stampText, boldFont, 8, stampBoxWidth - 20);
  let stampY = bottomBoxBottom + 16;
  for (const line of stampLines) {
    const sw = boldFont.widthOfTextAtSize(line, 8);
    page.drawText(line, {
      x: stampBoxX + (stampBoxWidth - sw) / 2,
      y: stampY,
      size: 8,
      font: boldFont,
      color: black,
    });
    stampY -= 9;
  }

  return pdfDoc.save();
}
