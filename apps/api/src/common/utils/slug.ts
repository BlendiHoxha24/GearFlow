/** Maximum slug length (matches the shortest slug column, categories.slug = 140). */
export const SLUG_MAX_LENGTH = 140;

/** URL-safe slug pattern: lowercase letters, digits and single hyphens. */
export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** "Canon EOS R5 — Body" → "canon-eos-r5-body" */
export function slugify(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '') // strip accents
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, SLUG_MAX_LENGTH)
    .replace(/-+$/g, '');
}

/**
 * Returns `base`, or `base-2`, `base-3`, … — the first candidate for which
 * `isTaken` resolves false.
 */
export async function uniqueSlug(
  base: string,
  isTaken: (slug: string) => Promise<boolean>,
  maxAttempts = 50,
): Promise<string> {
  const root = base || 'item';
  for (let i = 1; i <= maxAttempts; i++) {
    const suffix = i === 1 ? '' : `-${i}`;
    const candidate = `${root.slice(0, SLUG_MAX_LENGTH - suffix.length)}${suffix}`;
    if (!(await isTaken(candidate))) return candidate;
  }
  throw new Error(`Could not find a free slug for "${root}"`);
}
