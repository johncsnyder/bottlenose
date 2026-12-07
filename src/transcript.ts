/**
 * An episode's transcript: what is said, word by word or phrase by phrase,
 * and when. Read from the JSON a feed points to with `podcast:transcript`
 * (the Podcasting 2.0 format):
 *
 *   { "version": "1.0.0",
 *     "segments": [
 *       { "speaker": "Kevin", "startTime": 0.08, "endTime": 0.32, "body": "Have" },
 *       { "speaker": "Kevin", "startTime": 0.32, "endTime": 0.32, "body": " " },
 *       … ] }
 *
 * A segment may be a word (with the spaces between words as segments of
 * their own) or a whole phrase.
 *
 * A transcript's times are the show's: when each thing is said in the
 * episode as its makers published it. A downloaded file may have ads in it
 * that push everything after them later, so times are carried between the
 * two (`fileToShow`, `showToFile`) by the ads found in the file. That is
 * only as right as the ads found are: `lengthMismatch` says when the file
 * is longer than its feed says the episode is, which is what a missed ad
 * looks like.
 */

/** Something said: a word or a phrase, and when (seconds of the show). */
export interface Word {
  start: number;
  end: number;
  /** As it is to be shown, without the space before or after it. */
  text: string;
  /** Who says it, where the transcript says. */
  speaker?: string;
}

/** A stretch of words to show together: one speaker's, a few sentences. */
export interface Paragraph {
  speaker?: string;
  /** When it begins (seconds of the show). */
  start: number;
  /** The index of its first word among all the words, and how many it has. */
  first: number;
  count: number;
}

/**
 * The words of a Podcasting 2.0 JSON transcript, in order. Throws if it
 * isn't one.
 */
export function parseTranscript(json: unknown): Word[] {
  const segments = (json as { segments?: unknown } | null)?.segments;
  if (!Array.isArray(segments)) throw new Error("Not a JSON transcript");
  const words: Word[] = [];
  for (const s of segments as Record<string, unknown>[]) {
    const body = typeof s?.body === "string" ? s.body : "";
    const start = Number(s?.startTime);
    // A segment of nothing but space is the gap between two words.
    const text = body.replace(/\s+/g, " ").trim();
    if (!text || !Number.isFinite(start)) continue;
    const end = Number(s.endTime);
    words.push({
      start,
      end: Number.isFinite(end) && end >= start ? end : start,
      text,
      speaker: typeof s.speaker === "string" && s.speaker.trim()
        ? s.speaker.trim()
        : undefined,
    });
  }
  // Told in order, whatever order they came in.
  return words.sort((a, b) => a.start - b.start);
}

/** A paragraph this long ends at the next full stop (characters). */
const PARAGRAPH_CHARS = 320;
/** And one runs no longer than this, full stop or not. */
const PARAGRAPH_MAX_CHARS = 700;
/** A silence this long starts a new paragraph (seconds). */
const PARAGRAPH_PAUSE = 2.5;

/**
 * The words as paragraphs: a new one where the speaker changes, after a
 * long pause, once one has run on for a few sentences, and before each
 * word in `breaks` (indexes: where something comes between, an ad break).
 */
export function paragraphsOf(
  words: readonly Word[],
  breaks: ReadonlySet<number> = new Set(),
): Paragraph[] {
  const out: Paragraph[] = [];
  let current: Paragraph | undefined;
  let chars = 0;
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    const before = words[i - 1];
    const ended = !!before && /[.?!]["'”’)]?$/.test(before.text);
    if (
      !current || breaks.has(i) || w.speaker !== current.speaker ||
      w.start - before!.end > PARAGRAPH_PAUSE ||
      (ended && chars >= PARAGRAPH_CHARS) || chars >= PARAGRAPH_MAX_CHARS
    ) {
      current = { speaker: w.speaker, start: w.start, first: i, count: 0 };
      out.push(current);
      chars = 0;
    }
    current.count++;
    chars += w.text.length + 1;
  }
  return out;
}

/**
 * The index of the word being said at `time` (seconds of the show): the
 * last one begun. -1 before the first.
 */
export function wordAt(words: readonly Word[], time: number): number {
  let lo = 0;
  let hi = words.length - 1;
  let found = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (words[mid].start <= time) {
      found = mid;
      lo = mid + 1;
    } else hi = mid - 1;
  }
  return found;
}

/** A stretch of a file that isn't the show (an ad), in seconds of the file. */
export interface Inserted {
  start: number;
  end: number;
}

/**
 * When in the show a moment of the file is: the file's time, less the ads
 * before it. A moment inside an ad is the moment the ad interrupts.
 */
export function fileToShow(time: number, ads: readonly Inserted[]): number {
  let shift = 0;
  for (const ad of ads) {
    if (time >= ad.end) shift += ad.end - ad.start;
    else if (time > ad.start) return ad.start - shift;
    else break;
  }
  return time - shift;
}

/**
 * When in the file a moment of the show is: after every ad that comes
 * before it, or at it.
 */
export function showToFile(time: number, ads: readonly Inserted[]): number {
  let shift = 0;
  for (const ad of ads) {
    if (time + shift >= ad.start) shift += ad.end - ad.start;
    else break;
  }
  return time + shift;
}

/** The file may run this much over before it's said to (seconds). */
const MISMATCH_SLACK = 15;

/**
 * How much longer the audio is than it should be, in seconds, if it is by
 * enough to matter: its length with the ads found taken out (`showSeconds`)
 * against the episode's length as its feed gives it (`feedSeconds`). 0 if
 * it isn't, or the feed doesn't say. An ad that wasn't found is what makes
 * it longer, and puts the transcript out after it.
 *
 * (Not against how far the transcript runs: an episode goes on past its
 * last word, with music, for longer than the slack.)
 */
export function lengthMismatch(
  showSeconds: number,
  feedSeconds: number,
): number {
  if (!(showSeconds > 0) || !(feedSeconds > 0)) return 0;
  const over = showSeconds - feedSeconds;
  return over > MISMATCH_SLACK ? over : 0;
}
