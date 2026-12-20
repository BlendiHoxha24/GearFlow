/**
 * Case-insensitive "contains" filter for text typed by a user. Prisma passes the text
 * into a LIKE pattern as is, so "%" and "_" would match anything unless escaped.
 */
export function containsText(text: string): { contains: string; mode: 'insensitive' } {
  return { contains: text.replace(/[\\%_]/g, '\\$&'), mode: 'insensitive' };
}
