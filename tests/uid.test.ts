import { describe, it, expect } from "vitest";
import {
  UID_ALPHABET,
  UID_REGEX,
  extractUidFromQrPayload,
  isValidUidFormat,
  normalizeUid,
} from "@/lib/domain/uid";

describe("UID format and normalization", () => {
  it("excludes ambiguous characters 0, O, 1, I, L from the alphabet", () => {
    for (const forbidden of ["0", "O", "1", "I", "L"]) {
      expect(UID_ALPHABET).not.toContain(forbidden);
    }
    expect(UID_ALPHABET.length).toBe(31);
  });

  it("normalizes lowercase and surrounding whitespace", () => {
    expect(normalizeUid("  hwms-8k9p2x4m  ")).toBe("HWMS-8K9P2X4M");
  });

  it("accepts valid HWMS Reference IDs", () => {
    expect(isValidUidFormat("HWMS-8K9P2X4M")).toBe(true);
    expect(isValidUidFormat("hwms-23456789")).toBe(true);
    expect(UID_REGEX.test("HWMS-ABCDEFGH")).toBe(true);
  });

  it("rejects invalid prefixes, lengths, or ambiguous characters", () => {
    expect(isValidUidFormat("HWMS-8K9P2X4O")).toBe(false); // O forbidden
    expect(isValidUidFormat("HWMS-8K9P2X40")).toBe(false); // 0 forbidden
    expect(isValidUidFormat("HWMS-8K9P2X41")).toBe(false); // 1 forbidden
    expect(isValidUidFormat("HWMS-8K9P2X4I")).toBe(false); // I forbidden
    expect(isValidUidFormat("HWMS-8K9P2X4L")).toBe(false); // L forbidden
    expect(isValidUidFormat("HWMS-8K9P2X4")).toBe(false); // too short
    expect(isValidUidFormat("HWMS-8K9P2X4MN")).toBe(false); // too long
    expect(isValidUidFormat("SHOP-8K9P2X4M")).toBe(false); // wrong prefix
    expect(isValidUidFormat("")).toBe(false);
  });

  it("extracts valid UIDs from QR URLs, relative paths, and raw codes", () => {
    expect(extractUidFromQrPayload("https://pramanam.vercel.app/verify/HWMS-8K9P2X4M")).toBe(
      "HWMS-8K9P2X4M"
    );
    expect(extractUidFromQrPayload("http://localhost:3000/verify/hwms-8k9p2x4m?ref=qr")).toBe(
      "HWMS-8K9P2X4M"
    );
    expect(extractUidFromQrPayload("/verify/HWMS-8K9P2X4M")).toBe("HWMS-8K9P2X4M");
    expect(extractUidFromQrPayload("  HWMS-8K9P2X4M  ")).toBe("HWMS-8K9P2X4M");
    expect(extractUidFromQrPayload("https://evil.example.com/phish")).toBeNull();
    expect(extractUidFromQrPayload("https://pramanam.vercel.app/verify/HWMS-8K9P2X4O")).toBeNull();
  });
});
