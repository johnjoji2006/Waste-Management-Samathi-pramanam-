const SEARCH_FIELDS = [
  "shop_name",
  "owner_name",
  "uid",
  "ward",
  "address",
  "district",
  "created_by",
] as const;

/**
 * Sanitizes a user search string and splits it into at most 6 clean words
 * safe for PostgREST `ilike` filter expressions.
 */
export function tokenizeSearchQuery(raw: string): string[] {
  const cleaned = raw
    .trim()
    .replace(/[,()%*_\\'"`]/g, " ")
    .replace(/[/.\-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!cleaned) return [];
  return cleaned.split(" ").filter(Boolean).slice(0, 6);
}

/**
 * Builds PostgREST `.or(...)` filter strings—one per search word—so multi-word
 * queries match regardless of spacing, dots, or hyphens (e.g. "uj chicken" -> "U J CHICKEN").
 */
export function buildShopSearchOrFilters(raw: string): string[] {
  const words = tokenizeSearchQuery(raw);
  return words.map((word) => {
    const patterns: string[] = [];
    if (word.length === 1) {
      patterns.push(`%${word}%`);
    } else if (word.length === 2) {
      // Match both adjacent ("nr") and single-separator ("n r", "n.r", "n-r") without matching distant letters
      patterns.push(`%${word}%`, `%${word[0]}_${word[1]}%`);
    } else {
      const capped = word.slice(0, 24);
      patterns.push(`%${capped.split("").join("%")}%`);
    }

    const clauses: string[] = [];
    for (const field of SEARCH_FIELDS) {
      for (const pattern of patterns) {
        clauses.push(`${field}.ilike.${pattern}`);
      }
    }
    return clauses.join(",");
  });
}
