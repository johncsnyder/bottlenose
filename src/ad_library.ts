/**
 * Ads known by what they are: finding the ones the joins don't give away.
 *
 * An ad is a recording, used again and again: in another break of the same
 * episode, in other episodes, in other shows. Each ad found as a piece of
 * its own (ads.ts) is remembered here by a print of it: how many bytes it
 * is, and what its first and last few are. A long stretch taken for the
 * show is then looked at where an ad might be hiding: at its start, and at
 * each frame in it that begins at a zero. If the bytes there are a known
 * ad's from end to end, that much of the stretch is the ad.
 *
 * An ad never met as a piece of its own stays hidden. What's known grows
 * with every file looked through.
 */
import { MAX_AD_SECONDS, type Segment } from "./ads.ts";

/** What an ad is known by. */
export interface AdPrint {
  /** A hash of its first `EDGE_BYTES`. */
  head: string;
  /** A hash of its last `EDGE_BYTES`. */
  tail: string;
  bytes: number;
  seconds: number;
  /** When it was last met (ms). */
  seen: number;
}

/**
 * Where a known ad was found in a stretch taken for the show: at its start
 * (the last of a break, run on into the show), or inside it (begun at a
 * zero, after audio with little borrowed).
 */
export type HiddenAt = "start" | "inside";

/** Reads bytes `start` up to `end` of the file being looked through. */
export type ReadBytes = (start: number, end: number) => Promise<Uint8Array>;

/** How much of each end of an ad its print is taken from (a few frames). */
export const EDGE_BYTES = 2048;
/** Nothing shorter than this is remembered, or matched (seconds). */
const MIN_PRINT_SECONDS = 5;
/** No more prints than this are kept: those longest unmet go first. */
export const MAX_PRINTS = 1000;

async function hash(bytes: Uint8Array): Promise<string> {
  const digest = new Uint8Array(
    await crypto.subtle.digest("SHA-1", bytes as Uint8Array<ArrayBuffer>),
  );
  return [...digest.subarray(0, 8)]
    .map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** The ads known, by the hash of how each begins. */
export class AdLibrary {
  private readonly byHead = new Map<string, AdPrint[]>();
  /** Goes up whenever an ad not known before is added. */
  revision: number;

  constructor(prints: readonly AdPrint[] = [], revision = 0) {
    this.revision = revision;
    for (const p of prints) this.put(p);
  }

  private put(print: AdPrint): void {
    const list = this.byHead.get(print.head);
    if (list) list.push(print);
    else this.byHead.set(print.head, [print]);
  }

  /** The prints kept, most recently met first, up to `MAX_PRINTS`. */
  prints(): AdPrint[] {
    return [...this.byHead.values()].flat()
      .sort((a, b) => b.seen - a.seen).slice(0, MAX_PRINTS);
  }

  /** The known ads that begin as `head` says, longest first. */
  beginning(head: string): AdPrint[] {
    return [...this.byHead.get(head) ?? []].sort((a, b) => b.bytes - a.bytes);
  }

  /**
   * Remembers an ad, met at `now`. True if it wasn't known before (one
   * that was is noted as met again).
   */
  add(print: AdPrint): boolean {
    const known = this.byHead.get(print.head)?.find((p) =>
      p.bytes === print.bytes && p.tail === print.tail
    );
    if (known) {
      known.seen = Math.max(known.seen, print.seen);
      return false;
    }
    this.put(print);
    this.revision++;
    return true;
  }
}

/** The print of the ad that `segment` is, if it's long enough to have one. */
export async function printOf(
  segment: Segment,
  read: ReadBytes,
  now = Date.now(),
): Promise<AdPrint | undefined> {
  const bytes = segment.end - segment.start;
  if (segment.seconds < MIN_PRINT_SECONDS || bytes < 2 * EDGE_BYTES) {
    return undefined;
  }
  return {
    head: await hash(await read(segment.start, segment.start + EDGE_BYTES)),
    tail: await hash(await read(segment.end - EDGE_BYTES, segment.end)),
    bytes,
    seconds: segment.seconds,
    seen: now,
  };
}

/** Remembers the ads found as pieces of their own in a file. */
export async function learnAds(
  library: AdLibrary,
  ads: readonly Segment[],
  read: ReadBytes,
  now = Date.now(),
): Promise<void> {
  for (const ad of ads) {
    const print = await printOf(ad, read, now);
    if (print) library.add(print);
  }
}

/** The known ad that the bytes from `at` up to `limit` begin with, if any. */
async function adAt(
  library: AdLibrary,
  read: ReadBytes,
  at: number,
  limit: number,
  now: number,
): Promise<AdPrint | undefined> {
  if (limit - at < 2 * EDGE_BYTES) return undefined;
  const candidates = library.beginning(
    await hash(await read(at, at + EDGE_BYTES)),
  );
  for (const print of candidates) {
    const end = at + print.bytes;
    if (end > limit) continue;
    if (await hash(await read(end - EDGE_BYTES, end)) === print.tail) {
      print.seen = now;
      return print;
    }
  }
  return undefined;
}

/**
 * Finds the known ads hiding in the stretches taken for the show: `segments`
 * with each long one that isn't among `ads` split where a known ad is at
 * its start, or begins at one of the `zeros` in it (ads.ts: frames that
 * began at a zero, by place and time). Returns the file's segments so split,
 * which of them are ads (those given, and those found), and where each of
 * those found was: at the `start` of a stretch, or `inside` one.
 *
 * Only the long stretches are looked at. A short piece left to the show
 * (its credits, say) was left for a reason, and isn't second-guessed here.
 */
export async function findHiddenAds(
  segments: readonly Segment[],
  ads: readonly Segment[],
  zeros: readonly { at: number; time: number }[],
  library: AdLibrary,
  read: ReadBytes,
  now = Date.now(),
): Promise<
  { segments: Segment[]; ads: Segment[]; hidden: Map<Segment, HiddenAt> }
> {
  const isAd = new Set(ads);
  const out: Segment[] = [];
  const found = new Map<Segment, HiddenAt>();
  let startTime = 0;
  for (const s of segments) {
    const segmentStart = startTime;
    startTime += s.seconds;
    if (isAd.has(s) || s.seconds <= MAX_AD_SECONDS) {
      out.push(s);
      continue;
    }
    // Where the show's audio (as far as is known) begins, and when.
    let at = s.start;
    let time = segmentStart;
    /** Takes the known ads that follow one another from `at`. */
    const takeAds = async (where: HiddenAt) => {
      for (;;) {
        const print = await adAt(library, read, at, s.end, now);
        if (!print) return;
        const ad = { start: at, end: at + print.bytes, seconds: print.seconds };
        out.push(ad);
        found.set(ad, where);
        at = ad.end;
        time += ad.seconds;
      }
    };
    await takeAds("start");
    for (const zero of zeros) {
      if (zero.at <= at || zero.at >= s.end) continue;
      if (!await adAt(library, read, zero.at, s.end, now)) continue;
      // The show up to the zero, then the ad (and any after it).
      out.push({ start: at, end: zero.at, seconds: zero.time - time });
      at = zero.at;
      time = zero.time;
      await takeAds("inside");
    }
    const left = segmentStart + s.seconds - time;
    if (at < s.end) out.push({ start: at, end: s.end, seconds: left });
  }
  return { segments: out, ads: [...ads, ...found.keys()], hidden: found };
}
