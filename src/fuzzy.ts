/**
 * Fuzzy text search: finds a query's characters, in order, in a text, with
 * gaps allowed between them ("rdlb" finds "Radiolab").
 */

/** Lower case, without accents, so "cafe" finds "Café". */
const fold = (s: string) =>
  s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

/** A term's match may spread over this many times its own length. */
const MAX_SPREAD = 2;
/** Added to a term's score when its match starts a word. */
const WORD_START_BONUS = 0.5;

const isWordChar = (c: string | undefined) => !!c && /[\p{L}\p{N}]/u.test(c);

/**
 * How well one term (already folded) matches `text`: 1 when its characters
 * are found side by side, less the more they are spread out, plus a bonus at
 * the start of a word. Undefined when they aren't found in order, or only
 * too far apart to mean anything.
 */
function termScore(term: string, text: string): number | undefined {
  let best: number | undefined;
  for (let start = 0; start < text.length; start++) {
    if (text[start] !== term[0]) continue;
    // From this start, take each next character where it first appears.
    let at = start;
    let found = true;
    for (let i = 1; i < term.length; i++) {
      at = text.indexOf(term[i], at + 1);
      if (at < 0 || at - start >= term.length * MAX_SPREAD) {
        found = false;
        break;
      }
    }
    if (!found) continue;
    const span = at - start + 1;
    const score = term.length / span +
      (isWordChar(text[start - 1]) ? 0 : WORD_START_BONUS);
    if (best === undefined || score > best) best = score;
  }
  return best;
}

/**
 * How well `query` matches `text`, higher being better, or undefined if it
 * doesn't. The query's words are matched separately, in any order, and all
 * of them must be found.
 */
export function fuzzyScore(query: string, text: string): number | undefined {
  const terms = fold(query).split(/\s+/).filter(Boolean);
  if (terms.length === 0) return undefined;
  const folded = fold(text);
  let total = 0;
  for (const term of terms) {
    const score = termScore(term, folded);
    if (score === undefined) return undefined;
    total += score;
  }
  return total / terms.length;
}

/**
 * The items whose text matches `query`, best match first. Equal matches keep
 * the order they came in.
 */
export function fuzzySearch<T>(
  query: string,
  items: readonly T[],
  textOf: (item: T) => string,
): T[] {
  return items
    .map((item, index) => ({
      item,
      index,
      score: fuzzyScore(query, textOf(item)),
    }))
    .filter((m): m is typeof m & { score: number } => m.score !== undefined)
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map((m) => m.item);
}
