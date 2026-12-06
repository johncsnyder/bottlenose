/**
 * Where the ads are in episodes' downloaded files, to mark on the Now
 * Playing timeline.
 *
 * An episode's ads are looked for (ads.ts) in the file on the device: when
 * its download finishes, or when it comes into the player already
 * downloaded and hasn't been looked at. What's found is kept with the app's
 * data, and goes when the download does. (Unless "Auto-detect ads" has been
 * turned off, in More: then nothing is looked for.) With "Auto-skip ads" on (it's off unless
 * chosen, in More), playback passes over an ad when it runs into its start:
 * the ad's audio is left out of what the player is given (`adCuts`), so none
 * of it is heard.
 *
 * An ad the joins don't give away is found if it's known (ad_library.ts):
 * the ads found are remembered, on the device, and a file is looked through
 * again when it next comes into the player if more are known by then.
 *
 * Only downloads: hosts put different ads, of different lengths, into each
 * copy of a file they serve, so what's in the download says nothing about
 * the same episode streamed.
 */
import { effect, signal } from "@preact/signals";
import {
  AdLibrary,
  type AdPrint,
  findHiddenAds,
  learnAds,
} from "./ad_library.ts";
import {
  type AdCut,
  type AdRange,
  adRanges,
  findAds,
  SpliceScanner,
} from "./ads.ts";
import { cachedChunks, getChunk } from "./audio_cache.ts";
import { CHUNK_BYTES } from "./audio_stream.ts";
import type { Episode } from "./episodes.ts";
import { nowPlaying, preview, setSkipper } from "./player.ts";
import { savedAudio } from "./state.ts";
import * as store from "./store.ts";

/**
 * Raised when the way ads are found changes (ads.ts), so files looked
 * through before are looked through again.
 */
const DETECTOR = 5;

/** The ads found in one downloaded file. */
export interface AdMarks {
  /** The `DETECTOR` that found them. */
  detector?: number;
  /** How many ads were known (the library's revision) when it looked. */
  known?: number;
  /** How long the file's audio is, in seconds. */
  duration: number;
  /**
   * When the ads play, in seconds from the start, and the bytes they are
   * (none: no ads found).
   */
  ranges: AdCut[];
  /** Each ad by itself (`ranges` joins those in a row), and how it was found. */
  parts: AdPart[];
}

/**
 * One ad: when it plays (seconds), and how it was found. By its `joins`: it
 * is a piece of its own, between two joins. Or by being `known` (see
 * ad_library.ts), where the joins didn't show: at the start of a stretch
 * taken for the show, or inside one.
 */
export interface AdPart {
  start: number;
  end: number;
  how: "joins" | "known-start" | "known-inside";
}

/** What's been found, by episode id, for the episodes looked up so far. */
export const adMarks = signal<ReadonlyMap<string, AdMarks>>(new Map());

const key = (episodeId: string) => `ads:${episodeId}`;
/** Episodes being read from the device or looked through. */
const busy = new Set<string>();

function set(id: string, marks: AdMarks | undefined): void {
  const next = new Map(adMarks.value);
  if (marks) next.set(id, marks);
  else next.delete(id);
  adMarks.value = next;
}

const LIBRARY_KEY = "adLibrary";
let library: Promise<AdLibrary> | undefined;

/** The ads known, as kept on the device (read once). */
function adLibrary(): Promise<AdLibrary> {
  return library ??= store.get<{ revision: number; prints: AdPrint[] }>(
    LIBRARY_KEY,
  ).catch(() => undefined).then((kept) =>
    new AdLibrary(kept?.prints, kept?.revision)
  );
}

/** Reads a stretch of an episode's downloaded file. */
async function readBytes(
  episodeId: string,
  start: number,
  end: number,
): Promise<Uint8Array> {
  const out = new Uint8Array(end - start);
  for (let at = start; at < end;) {
    const index = Math.floor(at / CHUNK_BYTES);
    const data = await getChunk(episodeId, index);
    if (!data) throw new Error("Downloaded audio is missing");
    const from = at - index * CHUNK_BYTES;
    const part = new Uint8Array(data).subarray(from, from + end - at);
    if (!part.length) throw new Error("Downloaded audio is cut short");
    out.set(part, at - start);
    at += part.length;
  }
  return out;
}

/** Looks through an episode's downloaded file for ads. */
async function scan(e: Episode): Promise<AdMarks> {
  const scanner = new SpliceScanner();
  const count = await cachedChunks(e.id);
  for (let i = 0; i < count; i++) {
    const data = await getChunk(e.id, i);
    if (!data) throw new Error("Downloaded audio is missing");
    scanner.push(new Uint8Array(data));
  }
  const joined = scanner.finish();
  const apart = findAds(joined, e.minutes * 60);
  // The ads found as pieces of their own are remembered, and those known
  // are looked for in what was taken for the show.
  const known = await adLibrary();
  const before = known.revision;
  const read = (start: number, end: number) => readBytes(e.id, start, end);
  await learnAds(known, apart, read);
  const { segments, ads, hidden } = await findHiddenAds(
    joined,
    apart,
    scanner.zeros,
    known,
    read,
  );
  if (known.revision !== before || ads.length > apart.length) {
    // (Or one known was met again: when is kept, to drop the long unmet.)
    await store.set(LIBRARY_KEY, {
      revision: known.revision,
      prints: known.prints(),
    }).catch((err) => console.warn("Known ads not saved", err));
  }
  const isAd = new Set(ads);
  const parts: AdPart[] = [];
  let at = 0;
  for (const s of segments) {
    if (isAd.has(s)) {
      const where = hidden.get(s);
      parts.push({
        start: at,
        end: at + s.seconds,
        how: where ? `known-${where}` : "joins",
      });
    }
    at += s.seconds;
  }
  return {
    detector: DETECTOR,
    known: known.revision,
    duration: at,
    ranges: adRanges(segments, ads),
    parts,
  };
}

/**
 * Finds the ads in a downloaded episode, unless that's been done. With
 * `again`, looks afresh (the file is a new download). A file looked through
 * when fewer ads were known is looked through again, with what was found
 * the first time marked meanwhile.
 */
export async function findAdMarks(e: Episode, again = false): Promise<void> {
  if (!detectAds.value || busy.has(e.id)) return;
  busy.add(e.id);
  try {
    const known = await adLibrary();
    let marks = again
      ? undefined
      : adMarks.value.get(e.id) ?? await store.get<AdMarks>(key(e.id));
    if (marks?.detector === DETECTOR) {
      if (!adMarks.value.has(e.id)) set(e.id, marks);
      if (marks.known === known.revision) return;
    }
    marks = await scan(e);
    // Unless the download went while it was being looked through.
    if (!savedAudio.value.has(e.id)) return;
    await store.set(key(e.id), marks);
    set(e.id, marks);
  } catch (err) {
    console.warn("Ads not looked for", e.title, err);
  } finally {
    busy.delete(e.id);
  }
}

/** Forgets an episode's ads: its download has been removed. */
export function dropAdMarks(episodeId: string): void {
  set(episodeId, undefined);
  void store.del(key(episodeId));
}

/**
 * The ads to mark for an episode, as fractions (0..1) of its length: those
 * of its download, if it has one.
 */
export function adFractions(episodeId: string): AdRange[] | undefined {
  const marks = adMarks.value.get(episodeId);
  if (
    !detectAds.value || !marks || !marks.duration ||
    !savedAudio.value.has(episodeId)
  ) {
    return undefined;
  }
  return marks.ranges.map((r) => ({
    start: r.start / marks.duration,
    end: r.end / marks.duration,
  }));
}

const DETECT_KEY = "detectAds";
/**
 * Downloaded episodes are looked through for ads. On unless turned off (in
 * More); off, no file is looked through, and nothing found before is marked
 * or skipped.
 */
export const detectAds = signal(true);

export function setDetectAds(on: boolean): void {
  detectAds.value = on;
  void store.set(DETECT_KEY, on);
}

const SKIP_KEY = "skipAds";
/** Playback passes over the ads found, where it runs into them. */
export const skipAds = signal(false);

export function setSkipAds(on: boolean): void {
  skipAds.value = on;
  void store.set(SKIP_KEY, on);
}

/**
 * Being put this close after an ad's start (seconds) is being put at its
 * start: the scrubber moves in whole seconds.
 */
const AT_START = 0.5;

/**
 * Where playback should carry on from: the end of an ad it has just run
 * into the start of, playing from `from` to `to` (seconds), or is about to
 * be started at the start of (`from` and `to` the same); if ads are skipped.
 * An ad entered anywhere else (a seek into the middle of it) plays on.
 */
function pastAd(
  episodeId: string,
  from: number,
  to: number,
): number | undefined {
  if (
    !detectAds.value || !skipAds.value || !savedAudio.value.has(episodeId)
  ) {
    return undefined;
  }
  const ranges = adMarks.value.get(episodeId)?.ranges ?? [];
  return ranges.find((r) =>
    from <= r.start + AT_START && to >= r.start && to < r.end
  )?.end;
}

/**
 * The ads to leave out of an episode's audio as it's given to the player:
 * all those found, if ads are skipped.
 */
function adCuts(episodeId: string): readonly AdCut[] {
  if (
    !detectAds.value || !skipAds.value || !savedAudio.value.has(episodeId)
  ) {
    return [];
  }
  return adMarks.value.get(episodeId)?.ranges ?? [];
}

/**
 * Has what's kept about an episode's ads at hand, if anything is: so that
 * playback can start past an ad, not in it. (Doesn't look through the file:
 * that would keep the episode waiting.)
 */
async function haveAdMarks(e: Episode): Promise<void> {
  if (adMarks.value.has(e.id) || !skipAds.value || !detectAds.value) return;
  const marks = await store.get<AdMarks>(key(e.id)).catch(() => undefined);
  if (marks?.detector === DETECTOR && !adMarks.value.has(e.id)) {
    set(e.id, marks);
  }
}

/**
 * Starts looking for ads in whatever downloaded episode Now Playing shows,
 * and skipping them if that's wanted.
 */
export async function startAdMarks(): Promise<void> {
  setSkipper({ past: pastAd, cuts: adCuts, ready: haveAdMarks });
  // The choices first: no file is looked through if that's been turned off.
  const [detect, skip] = await Promise.all([
    store.get<boolean>(DETECT_KEY),
    store.get<boolean>(SKIP_KEY),
  ]).catch(() => []);
  if (detect === false) detectAds.value = false;
  if (skip) skipAds.value = true;
  effect(() => {
    if (!detectAds.value) return;
    for (const e of [nowPlaying.value, preview.value]) {
      if (e && savedAudio.value.has(e.id)) void findAdMarks(e);
    }
  });
}
