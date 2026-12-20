import { containsText } from './search.js';

describe('containsText', () => {
  it('leaves normal text alone', () => {
    expect(containsText('Canon R5')).toEqual({ contains: 'Canon R5', mode: 'insensitive' });
  });

  it('escapes LIKE wildcards so they match literally', () => {
    expect(containsText('50%_a\\b').contains).toBe('50\\%\\_a\\\\b');
  });
});
