/**
 * Finding the ads a podcast host has inserted into an MP3 file, from the
 * bytes alone. They are found in an episode's downloaded file, and marked
 * on the Now Playing timeline (ad_marks.ts).
 *
 * Hosts insert ads by joining separately encoded files, and the joins show
 * in the frames' bit reservoir pointers. A frame may borrow space from the
 * frames before it, and says how many bytes back its data begins; a file
 * that has just started has nothing to borrow, so each joined piece begins
 * with a pointer of zero where the audio before it was mid-flow. (Some
 * hosts' ads don't use the reservoir at all: a long run of zeros.) Cutting
 * at those points splits the file into the show's long stretches and short
 * pieces, the ads.
 *
 * Ads read out by the hosts are part of the show's own audio: not found.
 *
 * Not every join shows. The show's audio after an ad break often carries on
 * with its pointer as it was in the show's own file, and an ad that follows
 * audio with next to nothing borrowed begins at a zero like any other. Such
 * an ad is left attached to the show's stretch, at its start or its end;
 * those are found by what they are (ad_library.ts): the same recordings are
 * used again and again, and most have been met as pieces of their own.
 */
import { frameHeader } from "./mp3.ts";

/** A stretch of the file between two joins. */
export interface Segment {
  /** Byte offsets: from its first frame up to the next segment's. */
  start: number;
  end: number;
  seconds: number;
}

/** A pointer of zero is a join if the frame before pointed this far back. */
const RESET_FROM = 100;
/** This many frames in a row with a pointer of zero are their own piece. */
const ZERO_RUN = 20;
/** Bytes needed to tell what's at a position (an ID3v2 header). */
const LOOKAHEAD = 10;

const isId3v2 = (b: Uint8Array, i: number) =>
  b[i] === 0x49 && b[i + 1] === 0x44 && b[i + 2] === 0x33;

/**
 * Splits an MP3 file into segments at its joins. The file is given in
 * pieces, in order, of any sizes.
 */
export class SpliceScanner {
  /** Bytes given but not yet read: a frame cut short by the end of a piece. */
  private carry = new Uint8Array(0);
  /** Where `carry` starts in the file. */
  private base = 0;
  /** Bytes of a tag still to pass over. */
  private skip = 0;
  private readonly segments: Segment[] = [];
  private current: Segment | undefined;
  /** The frame before's pointer. */
  private previous = 0;
  /** How many frames in a row have had a pointer of zero. */
  private run = 0;
  /** Where that run began, and how long its segment was by then. */
  private runStart = { at: 0, seconds: 0 };
  /** How long the audio read so far is, in seconds. */
  private elapsed = 0;
  /**
   * Frames that began at a zero without being taken for a join (too little
   * was borrowed before them): where each is in the file, and when it
   * plays. A join may be at one all the same.
   */
  readonly zeros: { at: number; time: number }[] = [];

  push(piece: Uint8Array): void {
    this.read(piece, false);
  }

  /** The file's segments, once all of it has been given. */
  finish(): Segment[] {
    this.read(new Uint8Array(0), true);
    if (this.current) {
      this.segments.push({ ...this.current, end: this.base });
      this.current = undefined;
    }
    return this.segments;
  }

  private read(piece: Uint8Array, last: boolean): void {
    const buf = new Uint8Array(this.carry.length + piece.length);
    buf.set(this.carry);
    buf.set(piece, this.carry.length);
    let i = 0;
    while (i < buf.length) {
      if (this.skip) {
        const n = Math.min(this.skip, buf.length - i);
        i += n;
        this.skip -= n;
        continue;
      }
      if (buf.length - i < LOOKAHEAD && !last) break;
      if (isId3v2(buf, i) && buf.length - i >= LOOKAHEAD) {
        // Four 7-bit bytes of size, after a 10-byte header.
        this.skip = 10 +
          ((buf[i + 6] & 0x7f) << 21 | (buf[i + 7] & 0x7f) << 14 |
            (buf[i + 8] & 0x7f) << 7 | (buf[i + 9] & 0x7f)) +
          (buf[i + 5] & 0x10 ? 10 : 0);
        continue;
      }
      const frame = frameHeader(buf, i);
      if (!frame) {
        i++;
        continue;
      }
      const next = i + frame.size;
      if (next + LOOKAHEAD > buf.length) {
        if (!last) break;
        // The file's last frame, or what's left of one.
        if (next > buf.length) {
          i = buf.length;
          break;
        }
      } else if (!frameHeader(buf, next) && !isId3v2(buf, next)) {
        // Bytes that only look like a header: a frame is followed by one.
        i++;
        continue;
      }
      // The pointer is the first 9 bits of the side info (8 in MPEG2).
      const side = i + 4 + frame.crcBytes;
      const pointer = frame.v1
        ? buf[side] << 1 | buf[side + 1] >> 7
        : buf[side];
      this.frame(this.base + i, pointer, frame.seconds);
      i = next;
    }
    this.carry = buf.slice(i);
    this.base += i;
  }

  private cut(at: number): void {
    if (this.current) this.segments.push({ ...this.current, end: at });
    this.current = { start: at, end: at, seconds: 0 };
  }

  private frame(at: number, pointer: number, seconds: number): void {
    if (!this.current) this.cut(at);
    if (pointer === 0) {
      if (this.run === 0) {
        if (this.previous >= RESET_FROM) this.cut(at);
        else if (at > this.current!.start) {
          this.zeros.push({ at, time: this.elapsed });
        }
        this.runStart = { at, seconds: this.current!.seconds };
      }
      this.run++;
      // A long run that began without a clear reset is cut where it began.
      if (this.run === ZERO_RUN && this.runStart.at > this.current!.start) {
        const { at: start, seconds: before } = this.runStart;
        const run = this.current!.seconds - before;
        this.current!.seconds = before;
        this.cut(start);
        this.current!.seconds = run;
      }
    } else {
      if (this.run >= ZERO_RUN) this.cut(at);
      this.run = 0;
    }
    this.current!.seconds += seconds;
    this.elapsed += seconds;
    this.previous = pointer;
  }
}

/** Nothing longer than this is taken for an ad, or a run of them. */
export const MAX_AD_SECONDS = 5 * 60;
/** Less than this in all is likely not ads. */
const MIN_REMOVED_SECONDS = 5;
/**
 * How much shorter than the feed's duration the show may come out: the feed
 * gives whole minutes, and isn't exact.
 */
const HINT_SLACK_SECONDS = 60;

/**
 * The segments that are ads: the short ones, between the show's long
 * stretches. But what's left must be plausibly the whole show: about as long
 * as the feed says the episode is (`showSeconds`, 0 if unknown), and at
 * least half the file. Calling part of the show an ad is worse than missing
 * one.
 *
 * A show can have short pieces of its own (its credits, joined on after the
 * last ads). So while what's left is too short to be the show, the longest
 * of the short segments is taken to be part of it after all; and if that
 * leaves no ads worth the name, there are none.
 */
export function findAds(segments: Segment[], showSeconds: number): Segment[] {
  const sum = (list: Segment[]) => list.reduce((n, s) => n + s.seconds, 0);
  // Longest first.
  const ads = segments.filter((s) => s.seconds <= MAX_AD_SECONDS)
    .sort((a, b) => b.seconds - a.seconds);
  let removed = sum(ads);
  let kept = sum(segments) - removed;
  // The feed says the file is all show.
  if (showSeconds && kept + removed - showSeconds < MIN_REMOVED_SECONDS) {
    return [];
  }
  while (ads.length && kept < showSeconds - HINT_SLACK_SECONDS) {
    const back = ads.shift()!;
    removed -= back.seconds;
    kept += back.seconds;
  }
  if (removed < MIN_REMOVED_SECONDS || kept < removed) return [];
  const found = new Set(ads);
  return segments.filter((s) => found.has(s));
}

/** A stretch of a file's audio, in seconds from its start. */
export interface AdRange {
  start: number;
  end: number;
}

/**
 * A stretch of a file's audio, and the bytes that hold it: from its first
 * frame up to the first frame after it. So it can be left out exactly.
 */
export interface AdCut extends AdRange {
  startByte: number;
  endByte: number;
}

/**
 * When in the file the ads play, and where in it they are: `ads` (some of
 * `segments`), with ads that follow one another as one stretch.
 */
export function adRanges(
  segments: readonly Segment[],
  ads: readonly Segment[],
): AdCut[] {
  const isAd = new Set(ads);
  const ranges: AdCut[] = [];
  let at = 0;
  let open: AdCut | undefined;
  for (const s of segments) {
    if (isAd.has(s)) {
      if (!open) {
        ranges.push(
          open = { start: at, end: at, startByte: s.start, endByte: s.start },
        );
      }
      open.end = at + s.seconds;
      open.endByte = s.end;
    } else open = undefined;
    at += s.seconds;
  }
  return ranges;
}
