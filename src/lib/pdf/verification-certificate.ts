import { PDFDocument, PageSizes, StandardFonts, degrees, rgb } from "pdf-lib";
import { SAMATHI_CONFIG, getPublicSiteUrl } from "@/config/samathi";
import { formatDateCertificate } from "@/lib/domain/status";
import { toWinAnsiSafe, wrapText } from "@/lib/pdf/letterpad";
import type { ComputedShopStatus, PublicVerifiedShop } from "@/types/database";

const STATUS_META: Record<
  ComputedShopStatus,
  { stamp: string; label: string; color: ReturnType<typeof rgb> }
> = {
  active: {
    stamp: "VERIFIED",
    label: "VERIFIED & ACTIVE",
    color: rgb(0.086, 0.604, 0.263),
  },
  expired: {
    stamp: "EXPIRED",
    label: "EXPIRED",
    color: rgb(0.875, 0.475, 0.039),
  },
  revoked: {
    stamp: "REVOKED",
    label: "REVOKED",
    color: rgb(0.863, 0.122, 0.122),
  },
};

export async function generateVerificationCertificatePdf(
  shop: PublicVerifiedShop
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(`Certificate of Authenticity - ${shop.uid}`);
  pdfDoc.setAuthor(SAMATHI_CONFIG.organizationName);
  pdfDoc.setSubject(`Public Verification Record for ${shop.uid}`);

  const page = pdfDoc.addPage(PageSizes.A5);
  const { width, height } = page.getSize();

  const regularFont = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const navy = rgb(0.102, 0.231, 0.545);
  const gold = rgb(0.894, 0.78, 0.337);
  const dark = rgb(0.102, 0.106, 0.129);
  const muted = rgb(0.267, 0.275, 0.318);
  const statusMeta = STATUS_META[shop.computed_status];

  // Outer gold border card
  const margin = 24;
  page.drawRectangle({
    x: margin,
    y: margin,
    width: width - margin * 2,
    height: height - margin * 2,
    borderColor: gold,
    borderWidth: 2,
    color: rgb(1, 1, 1),
  });

  // Top header organization line inside card
  const orgTitle = toWinAnsiSafe(SAMATHI_CONFIG.organizationName);
  const orgW = boldFont.widthOfTextAtSize(orgTitle, 11);
  page.drawText(orgTitle, {
    x: (width - orgW) / 2,
    y: height - 52,
    size: 11,
    font: boldFont,
    color: navy,
  });

  const regText = toWinAnsiSafe(`Reg. No: ${SAMATHI_CONFIG.registrationNo}`);
  const regW = regularFont.widthOfTextAtSize(regText, 8.5);
  page.drawText(regText, {
    x: (width - regW) / 2,
    y: height - 66,
    size: 8.5,
    font: regularFont,
    color: muted,
  });

  // Angled Stamp Box
  const stampW = 136;
  const stampH = 44;
  const stampX = width / 2 - stampW / 2;
  const stampY = height - 134;
  page.drawRectangle({
    x: stampX,
    y: stampY,
    width: stampW,
    height: stampH,
    borderColor: statusMeta.color,
    borderWidth: 2.5,
    rotate: degrees(8),
  });
  const stampTextW = boldFont.widthOfTextAtSize(statusMeta.stamp, 20);
  page.drawText(statusMeta.stamp, {
    x: stampX + (stampW - stampTextW) / 2,
    y: stampY + 15,
    size: 20,
    font: boldFont,
    color: statusMeta.color,
    rotate: degrees(8),
  });

  // Heading & Ref ID
  const heading = "CERTIFICATE OF AUTHENTICITY";
  const headingW = boldFont.widthOfTextAtSize(heading, 14);
  const headingY = height - 168;
  page.drawText(heading, {
    x: (width - headingW) / 2,
    y: headingY,
    size: 14,
    font: boldFont,
    color: navy,
  });
  page.drawLine({
    start: { x: (width - headingW) / 2, y: headingY - 4 },
    end: { x: (width + headingW) / 2, y: headingY - 4 },
    thickness: 1.5,
    color: navy,
  });

  const refLine = `Ref ID: ${toWinAnsiSafe(shop.uid)}`;
  const refW = boldFont.widthOfTextAtSize(refLine, 12);
  page.drawText(refLine, {
    x: (width - refW) / 2,
    y: headingY - 24,
    size: 12,
    font: boldFont,
    color: dark,
  });

  // Key-value rows
  const leftX = 48;
  const maxValW = width - leftX * 2;
  let y = headingY - 58;

  const rows: Array<{ label: string; value: string; color?: ReturnType<typeof rgb> }> = [
    { label: "Shop Name: ", value: shop.shop_name },
    { label: "Owner Name: ", value: shop.owner_name },
    { label: "Location: ", value: shop.ward },
    { label: "Address: ", value: shop.address },
    { label: "Date of Issue: ", value: formatDateCertificate(shop.issue_date) },
    { label: "Valid Until: ", value: formatDateCertificate(shop.valid_until) },
    { label: "Status: ", value: statusMeta.label, color: statusMeta.color },
  ];

  for (const row of rows) {
    const labelW = regularFont.widthOfTextAtSize(row.label, 10.5);
    page.drawText(row.label, {
      x: leftX,
      y,
      size: 10.5,
      font: regularFont,
      color: dark,
    });

    const wrapped = wrapText(row.value, boldFont, 10.5, Math.max(80, maxValW - labelW));
    for (let i = 0; i < wrapped.length; i++) {
      page.drawText(wrapped[i], {
        x: i === 0 ? leftX + labelW : leftX + 12,
        y,
        size: 10.5,
        font: boldFont,
        color: row.color ?? dark,
      });
      y -= 15;
    }
    y -= 6;
  }

  // Bottom-right Samathi Logo + Issued by HWMS
  const sealX = width - 102;
  const sealY = 96;
  if (SAMATHI_CONFIG.logoPublicPath) {
    try {
      const resp = await fetch(SAMATHI_CONFIG.logoPublicPath);
      if (resp.ok) {
        const bytes = await resp.arrayBuffer();
        const isPng = SAMATHI_CONFIG.logoPublicPath.toLowerCase().endsWith(".png");
        const img = isPng ? await pdfDoc.embedPng(bytes) : await pdfDoc.embedJpg(bytes);
        page.drawImage(img, {
          x: sealX,
          y: sealY,
          width: 56,
          height: 56,
        });
      }
    } catch {
      // Ignore logo fetch errors offline
    }
  }
  const issuedText = "Issued by HWMS";
  const issuedW = boldFont.widthOfTextAtSize(issuedText, 9);
  page.drawText(issuedText, {
    x: sealX + (56 - issuedW) / 2,
    y: sealY - 12,
    size: 9,
    font: boldFont,
    color: dark,
  });

  // Footer URL note
  const siteHost = getPublicSiteUrl().replace(/^https?:\/\//, "");
  const note = `Verify that the URL in your browser is ${siteHost}/verify/${shop.uid}. Digital verification snapshot — not valid as a stamped letterpad.`;
  const noteLines = wrapText(note, regularFont, 7.5, width - 80);
  let noteY = 56;
  for (const line of noteLines) {
    const lw = regularFont.widthOfTextAtSize(line, 7.5);
    page.drawText(line, {
      x: (width - lw) / 2,
      y: noteY,
      size: 7.5,
      font: regularFont,
      color: muted,
    });
    noteY -= 10;
  }

  return pdfDoc.save();
}
