/** Builds an ILIKE pattern that treats the user's text literally (escapes % _ \). */
export function likePattern(q: string): string {
  return `%${q.replace(/[\\%_]/g, (m) => `\\${m}`)}%`;
}
