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
