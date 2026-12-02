/**
 * Where the ads are in episodes' downloaded files, to mark on the Now
 * Playing timeline.
 *
 * An episode's ads are looked for (ads.ts) in the file on the device: when
 * its download finishes, or when it comes into the player already
 * downloaded and hasn't been looked at. What's found is kept with the app's
 * data, and goes when the download does. With "Skip ads" on (it's off unless
 * chosen, in More), playback passes over an ad when it runs into its start.
 *
 * Only downloads: hosts put different ads, of different lengths, into each
 * copy of a file they serve, so what's in the download says nothing about
 * the same episode streamed.
 */
import { effect, signal } from "@preact/signals";
import { type AdRange, adRanges, findAds, SpliceScanner } from "./ads.ts";
import { cachedChunks, getChunk } from "./audio_cache.ts";
import type { Episode } from "./episodes.ts";
import { nowPlaying, preview, setSkipper } from "./player.ts";
import { savedAudio } from "./state.ts";
import * as store from "./store.ts";

/**
 * Raised when the way ads are found changes (ads.ts), so files looked
 * through before are looked through again.
 */
const DETECTOR = 2;

/** The ads found in one downloaded file. */
export interface AdMarks {
  /** The `DETECTOR` that found them. */
  detector?: number;
  /** How long the file's audio is, in seconds. */
  duration: number;
  /** When the ads play, in seconds from the start (none: no ads found). */
  ranges: AdRange[];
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

/** Looks through an episode's downloaded file for ads. */
async function scan(e: Episode): Promise<AdMarks> {
  const scanner = new SpliceScanner();
  const count = await cachedChunks(e.id);
  for (let i = 0; i < count; i++) {
    const data = await getChunk(e.id, i);
    if (!data) throw new Error("Downloaded audio is missing");
    scanner.push(new Uint8Array(data));
  }
  const segments = scanner.finish();
  return {
    detector: DETECTOR,
    duration: segments.reduce((n, s) => n + s.seconds, 0),
    ranges: adRanges(segments, findAds(segments, e.minutes * 60)),
  };
}

/**
 * Finds the ads in a downloaded episode, unless that's been done. With
 * `again`, looks afresh (the file is a new download).
 */
export async function findAdMarks(e: Episode, again = false): Promise<void> {
  if (busy.has(e.id) || (!again && adMarks.value.has(e.id))) return;
  busy.add(e.id);
  try {
    let marks = again ? undefined : await store.get<AdMarks>(key(e.id));
    if (marks?.detector !== DETECTOR) {
      marks = await scan(e);
      // Unless the download went while it was being looked through.
      if (!savedAudio.value.has(e.id)) return;
      await store.set(key(e.id), marks);
    }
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
  if (!marks || !marks.duration || !savedAudio.value.has(episodeId)) {
    return undefined;
  }
  return marks.ranges.map((r) => ({
    start: r.start / marks.duration,
    end: r.end / marks.duration,
  }));
}

const SKIP_KEY = "skipAds";
/** Playback passes over the ads found, where it runs into them. */
export const skipAds = signal(false);

export function setSkipAds(on: boolean): void {
  skipAds.value = on;
  void store.set(SKIP_KEY, on);
}

/**
 * Where playback should carry on from, having played from `from` to `to`
 * (seconds): the end of an ad it has just run into, if ads are skipped.
 * An ad entered any other way (a seek into it) plays on.
 */
function pastAd(
  episodeId: string,
  from: number,
  to: number,
): number | undefined {
  if (!skipAds.value || !savedAudio.value.has(episodeId)) return undefined;
  const ranges = adMarks.value.get(episodeId)?.ranges ?? [];
  return ranges.find((r) => from <= r.start && to >= r.start && to < r.end)
    ?.end;
}

/**
 * Starts looking for ads in whatever downloaded episode Now Playing shows,
 * and skipping them if that's wanted.
 */
export function startAdMarks(): void {
  void store.get<boolean>(SKIP_KEY).then((on) => {
    if (on) skipAds.value = true;
  });
  setSkipper(pastAd);
  effect(() => {
    for (const e of [nowPlaying.value, preview.value]) {
      if (e && savedAudio.value.has(e.id)) void findAdMarks(e);
    }
  });
}
