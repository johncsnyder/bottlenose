/**
 * Keeps subscribed shows' cover images on the device (IndexedDB), in both
 * sizes, so "Your shows", the Inbox and show pages have artwork offline.
 */
import { signal } from "@preact/signals";
import { fetchBytes } from "./net.ts";
import { artworkUrlFor, type Show } from "./shows.ts";
import * as store from "./store.ts";

interface SavedImage {
  type: string;
  data: ArrayBuffer;
}

const key = (url: string) => `art:${url}`;

/**
 * Covers in use from the device this session: remote URL to a `blob:` URL of
 * the saved copy, which works offline.
 */
const local = signal<ReadonlyMap<string, string>>(new Map());

/**
 * Covers saved during this session, not yet in `local`. Their remote copies
 * are already on screen, and swapping an image's source makes it blink (the
 * monogram shows through for a frame), so they're only switched to if the
 * connection drops; otherwise they take over at the next launch.
 */
const fresh = new Map<string, SavedImage>();

/** Each cover is read or fetched once, however many times it's asked for. */
const pending = new Map<string, Promise<void>>();

/**
 * An image of each cover in use, kept loaded for as long as the app is open.
 * A cover that is already loaded is drawn along with the rest of a screen;
 * one that isn't comes a frame or two later, after its monogram.
 */
const held = new Map<string, HTMLImageElement>();

/** Loads the image at `src` and keeps it; resolves once it can be drawn. */
function hold(src: string): Promise<void> {
  if (held.has(src)) return Promise.resolve();
  const img = new Image();
  held.set(src, img);
  return new Promise((resolve) => {
    // One that can't be loaded falls back to the monogram where it's shown.
    img.onerror = () => resolve();
    img.onload = () => {
      resolve();
      // Decoded ahead, without waiting, so its first drawing is quick.
      void img.decode().catch(() => {});
    };
    img.src = src;
  });
}

function use(url: string, image: SavedImage): Promise<void> {
  if (local.value.has(url)) return Promise.resolve();
  const blob = new Blob([image.data], { type: image.type });
  const src = URL.createObjectURL(blob);
  local.value = new Map(local.value).set(url, src);
  return hold(src);
}

addEventListener("offline", () => {
  for (const [url, image] of fresh) void use(url, image);
  fresh.clear();
});

/** Makes one cover available offline: from the device, else the network. */
function keep(url: string): Promise<void> {
  let job = pending.get(url);
  if (!job) {
    job = (async () => {
      if (local.value.has(url)) return;
      const saved = await store.get<SavedImage>(key(url));
      if (saved) return void use(url, saved);
      const image = await fetchBytes(url);
      await store.set(key(url), image);
      if (navigator.onLine) fresh.set(url, image);
      else void use(url, image);
    })();
    pending.set(url, job);
    // A failure (offline, say) is retried the next time it's asked for.
    job.catch(() => pending.delete(url));
  }
  return job;
}

const urlsOf = (show: Show) =>
  [artworkUrlFor(show, "small"), artworkUrlFor(show, "large")]
    .filter((u): u is string => !!u);

/**
 * Brings in the covers of `shows` that are on the device, and resolves once
 * they can be drawn: the app waits for this before it draws anything, so
 * that covers neither swap in nor arrive after their screens. Covers that
 * aren't on the device are then fetched, without waiting.
 */
export async function loadArtwork(shows: readonly Show[]): Promise<void> {
  await Promise.all(
    shows.flatMap(urlsOf).map(async (url) => {
      const saved = await store.get<SavedImage>(key(url)).catch(() =>
        undefined
      );
      if (saved) await use(url, saved);
    }),
  );
  for (const show of shows) void keepArtwork(show);
}

/** Saves `show`'s covers to the device, if they aren't there already. */
export async function keepArtwork(show: Show): Promise<void> {
  const results = await Promise.allSettled(urlsOf(show).map(keep));
  for (const r of results) {
    if (r.status === "rejected") {
      console.warn("Artwork not saved", show.name, r.reason);
    }
  }
}

/**
 * Removes `show`'s covers from the device. A copy already on screen stays in
 * use until the app closes, so the image doesn't blink.
 */
export async function dropArtwork(show: Show): Promise<void> {
  for (const url of urlsOf(show)) {
    pending.delete(url);
    fresh.delete(url);
    await store.del(key(url));
  }
}

/**
 * `show` with `artworkLocal` pointing at whichever of its covers are on the
 * device. Reads a signal, so components that call it re-render as covers
 * arrive.
 */
export function withLocalArtwork(show: Show): Show {
  const small = artworkUrlFor(show, "small");
  const large = artworkUrlFor(show, "large");
  const artworkLocal = {
    small: small && local.value.get(small),
    large: large && local.value.get(large),
  };
  return artworkLocal.small || artworkLocal.large
    ? { ...show, artworkLocal }
    : show;
}
