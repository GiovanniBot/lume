/**
 * Personal concepts get `slug.xxxxxx`, where the suffix is the first 6 hex characters of
 * sha256(owner id). Different learners can then use the same slug without clashing, and
 * global ids (which never contain a dot) can't be squatted. Mirrors `public.personal_concept_id`.
 */
export async function personalConceptId(slug: string, ownerId: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ownerId));
  const hex = [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${slug}.${hex.slice(0, 6)}`;
}

/** The slug part of a concept id (drops a personal suffix if present). */
export function conceptSlug(conceptId: string): string {
  return conceptId.split('.')[0] ?? conceptId;
}
