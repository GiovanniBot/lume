/** Length in Unicode code points, matching Postgres `char_length` (an emoji counts as 1). */
export function charLength(text: string): number {
  return [...text].length;
}

/**
 * Canonical form used to decide whether two answer options are "the same":
 * case and surrounding/repeated whitespace are ignored. Mirrors `public.normalize_option` in SQL.
 */
export function normalizeOption(text: string): string {
  return text.trim().replace(/\s+/g, ' ').toLowerCase();
}
