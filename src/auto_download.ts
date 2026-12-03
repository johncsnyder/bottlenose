/**
 * Downloading episodes as they are added to the queue, if that's chosen (in
 * More; it's off unless it is), so that what's lined up to play is on the
 * device.
 *
 * With "Auto-download only on Wi-Fi" as well, an episode queued on any other connection
 * waits, and is downloaded once Wi-Fi is back (if it's still queued).
 */
import { effect, signal } from "@preact/signals";
import type { Episode } from "./episodes.ts";
import { downloadAll } from "./library.ts";
import { findEpisode, queue, savedIds } from "./state.ts";
import * as store from "./store.ts";

const ON_KEY = "autoDownload";
const WIFI_KEY = "autoDownloadWifi";
const WAITING_KEY = "autoDownloadWaiting";

/** Episodes are downloaded as they're queued. */
export const autoDownload = signal(false);
/** But only on Wi-Fi. */
export const autoDownloadWifi = signal(false);

/** What the browser says of the connection (not every browser does). */
interface Connection extends EventTarget {
  type?: string;
}
const connection =
  (navigator as Navigator & { connection?: Connection }).connection;

/**
 * Whether the device is on Wi-Fi (or a cable), where that can be told:
 * the Android app, and Chrome on Android. Elsewhere, unknown.
 */
function onWifi(): boolean | undefined {
  const type = connection?.type;
  if (!type || type === "unknown") return undefined;
  return type === "wifi" || type === "ethernet";
}

/** "Auto-download only on Wi-Fi" can be kept to here: the connection's kind can be told. */
export const canTellWifi = onWifi() !== undefined;

/** Queued episodes held back for Wi-Fi, by id. */
let waiting = new Set<string>();

function setWaiting(next: Set<string>): void {
  waiting = next;
  void store.set(WAITING_KEY, [...next]);
}

/** Downloads those of `ids` that are still to be, or holds them for Wi-Fi. */
function fetchQueued(ids: Iterable<string>): void {
  const wanted = [...ids].map(findEpisode).filter((e): e is Episode =>
    !!e && !!e.audioUrl && !savedIds.value.has(e.id)
  );
  if (wanted.length === 0) return;
  // Unknown counts as Wi-Fi: where it can't be told, it can't be kept to.
  if (autoDownloadWifi.value && onWifi() === false) {
    setWaiting(new Set([...waiting, ...wanted.map((e) => e.id)]));
    return;
  }
  void downloadAll(wanted);
}

/** Downloads what was held back, now that it may be. */
function fetchWaiting(): void {
  if (waiting.size === 0 || !autoDownload.value) return;
  if (autoDownloadWifi.value && onWifi() === false) return;
  const ids = [...waiting].filter((id) => queue.ids.value.has(id));
  setWaiting(new Set());
  fetchQueued(ids);
}

export function setAutoDownload(on: boolean): void {
  autoDownload.value = on;
  void store.set(ON_KEY, on);
  // Turned on: what's queued already is wanted too.
  if (on) fetchQueued(queue.ids.value);
  else setWaiting(new Set());
}

export function setAutoDownloadWifi(on: boolean): void {
  autoDownloadWifi.value = on;
  void store.set(WIFI_KEY, on);
  if (!on) fetchWaiting();
}

/**
 * Starts downloading what's added to the queue, if that's chosen. `ready`
 * resolves once the app's episodes and queue are loaded.
 */
export async function startAutoDownload(
  ready: Promise<unknown>,
): Promise<void> {
  const [on, wifi, held] = await Promise.all([
    store.get<boolean>(ON_KEY),
    store.get<boolean>(WIFI_KEY),
    store.get<string[]>(WAITING_KEY),
    ready,
  ]).catch(() => []);
  if (on) autoDownload.value = true;
  if (wifi) autoDownloadWifi.value = true;
  waiting = new Set(held ?? []);
  // What's queued as the app starts was queued before: only what's added
  // from here on is new.
  let known = queue.ids.value;
  effect(() => {
    const now = queue.ids.value;
    const added = [...now].filter((id) => !known.has(id));
    known = now;
    if (autoDownload.peek() && added.length) fetchQueued(added);
  });
  connection?.addEventListener("change", fetchWaiting);
  fetchWaiting();
}
