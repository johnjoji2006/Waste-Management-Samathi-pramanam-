/**
 * Unambiguous uppercase alphabet for Reference IDs (excludes 0, O, 1, I, L).
 */
export const UID_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
export const UID_PREFIX = "HWMS-";
export const UID_RANDOM_LENGTH = 8;
export const UID_REGEX = /^HWMS-[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{8}$/;

export function normalizeUid(input: string): string {
  return input.trim().toUpperCase();
}

export function isValidUidFormat(input: string): boolean {
  return UID_REGEX.test(normalizeUid(input));
}

/**
 * Extracts a valid HWMS-XXXXXXXX Reference ID from a scanned QR payload.
 * Accepts full verification URLs (https://.../verify/HWMS-...), relative paths,
 * or raw Reference IDs. Returns null if no valid Pramanam ID is present.
 */
export function extractUidFromQrPayload(rawPayload: string): string | null {
  const trimmed = rawPayload.trim();
  if (!trimmed) return null;

  if (isValidUidFormat(trimmed)) {
    return normalizeUid(trimmed);
  }

  // Try parsing as full URL or relative path containing /verify/<uid>
  const verifyMatch = /\/verify\/([^/?#]+)/i.exec(trimmed);
  if (verifyMatch?.[1]) {
    let candidate = verifyMatch[1];
    try {
      candidate = decodeURIComponent(candidate);
    } catch {
      // Keep raw segment if malformed percent-encoding
    }
    if (isValidUidFormat(candidate)) {
      return normalizeUid(candidate);
    }
  }

  // Fallback: match standalone token inside text
  const tokenMatch = /\b(HWMS-[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{8})\b/i.exec(trimmed);
  if (tokenMatch?.[1]) {
    return normalizeUid(tokenMatch[1]);
  }

  return null;
}
