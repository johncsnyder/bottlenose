/**
 * Loads shows' covers ahead of showing them, so a list can hold its rows
 * back until their artwork is ready instead of drawing the monogram first
 * and swapping the cover in a moment later.
 */
import { signal } from "@preact/signals";
import { artworkUrlFor, type Show } from "./shows.ts";

/**
 * - "loaded": in the browser's cache, so it will draw at once.
 * - "failed": couldn't be loaded; show the monogram instead.
 * - "slow": still loading after `SLOW_MS`; stop waiting and show the
 *   monogram, with the cover appearing over it if it arrives.
 */
export type ArtStatus = "loaded" | "failed" | "slow";

/** How long a list waits for one cover before going ahead without it. */
const SLOW_MS = 4000;

/** What's known about each cover, by URL. Absent means still loading. */
export const artStatus = signal<ReadonlyMap<string, ArtStatus>>(new Map());

/**
 * The image of each cover asked for, kept for as long as the app is open: a
 * cover that is still loaded is drawn along with the rest of its screen,
 * where one the browser has let go of comes a frame or two later.
 */
const requested = new Map<string, HTMLImageElement>();

type Size = "small" | "large";

function set(url: string, status: ArtStatus): void {
  artStatus.value = new Map(artStatus.value).set(url, status);
}

/**
 * Starts loading the covers of `shows`, in the size they'll be shown at,
 * that haven't been asked for yet.
 */
export function preloadArtwork(
  shows: readonly Show[],
  size: Size = "small",
): void {
  for (const show of shows) {
    const url = artworkUrlFor(show, size);
    if (!url || requested.has(url)) continue;
    const img = new Image();
    requested.set(url, img);
    const slow = setTimeout(() => set(url, "slow"), SLOW_MS);
    img.onload = () => {
      // Decoded as well, so its first drawing doesn't hold the screen up.
      void img.decode().catch(() => {}).then(() => {
        clearTimeout(slow);
        set(url, "loaded");
      });
    };
    img.onerror = () => {
      clearTimeout(slow);
      set(url, "failed");
    };
    img.src = url;
  }
}

/**
 * Splits `shows` by whether their artwork is settled: `shows` come back in
 * the same order, those whose cover failed without their artwork URLs (so
 * only the monogram is drawn), and `waiting` holds the ids of those whose
 * cover is still loading.
 */
export function settleArtwork(
  shows: readonly Show[],
  status: ReadonlyMap<string, ArtStatus>,
  size: Size = "small",
): { shows: Show[]; waiting: Set<string> } {
  const waiting = new Set<string>();
  const settled = shows.map((show) => {
    const url = artworkUrlFor(show, size);
    if (!url) return show;
    const s = status.get(url);
    if (s === undefined) waiting.add(show.id);
    return s === "failed"
      ? { ...show, artworkUrl: undefined, artworkUrlSmall: undefined }
      : show;
  });
  return { shows: settled, waiting };
}
