import { SLUG_MAX_LENGTH, SLUG_PATTERN, slugify, uniqueSlug } from './slug.js';

describe('slugify', () => {
  it.each([
    ['Canon EOS R5 — Body', 'canon-eos-r5-body'],
    ['  Lights & Stands  ', 'lights-and-stands'],
    ['Überhöhe Gerüst', 'uberhohe-gerust'],
    ['---', ''],
  ])('%j → %j', (input, expected) => {
    expect(slugify(input)).toBe(expected);
  });

  it('produces valid, bounded slugs', () => {
    const slug = slugify('a '.repeat(200));
    expect(slug.length).toBeLessThanOrEqual(SLUG_MAX_LENGTH);
    expect(slug).toMatch(SLUG_PATTERN);
  });
});

describe('uniqueSlug', () => {
  it('returns the base slug when it is free', async () => {
    await expect(uniqueSlug('drill', () => Promise.resolve(false))).resolves.toBe('drill');
  });

  it('appends a counter until a free slug is found', async () => {
    const taken = new Set(['drill', 'drill-2']);
    await expect(uniqueSlug('drill', (s) => Promise.resolve(taken.has(s)))).resolves.toBe(
      'drill-3',
    );
  });

  it('falls back to "item" for empty bases', async () => {
    await expect(uniqueSlug('', () => Promise.resolve(false))).resolves.toBe('item');
  });
});
