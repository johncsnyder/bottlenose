/**
 * The user's library: subscribing, keeping subscribed shows' episode lists
 * on the device (so the Inbox and show pages work offline), refreshing them
 * from their feeds, and downloading episodes.
 */
import { signal } from "@preact/signals";
import { dropArtwork, keepArtwork } from "./artwork_cache.ts";
import { dropEpisode } from "./audio_cache.ts";
import { ChunkStream } from "./audio_stream.ts";
import { type Episode, notYetKept, releasedRecently } from "./episodes.ts";
import { type Feed, loadFeed } from "./feed.ts";
import { isNative } from "./net.ts";
import type { Show } from "./shows.ts";
import {
  addToInbox,
  catalog,
  downloading,
  downloads,
  feedKey,
  isSampleShow,
  pendingDownloads,
  removeFromInbox,
  savedAudio,
  savedIds,
  savedShows,
  saveShow,
  setCatalog,
  subscriptions,
} from "./state.ts";
import * as store from "./store.ts";

/** True while the subscribed shows' feeds are being fetched. */
export const refreshing = signal(false);
/**
 * How the last refresh went: what went wrong, which stays until the next
 * refresh, or for a few seconds that every show was refreshed.
 */
export const refreshNote = signal<string | undefined>(undefined);
/**
 * True from the start of a refresh until another may be started: the
 * refresh button is out of use meanwhile, and comes back at the moment the
 * "All shows refreshed." note goes.
 */
export const refreshCooling = signal(false);
/** A refresh can't be asked for again for this long. */
const REFRESH_COOLDOWN_MS = 5000;
/** The note shows for at least this long, when a refresh runs long. */
const REFRESHED_NOTE_MIN_MS = 2000;

const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));

/** A short message for the user, shown for a few seconds (ui/toast.tsx). */
export const notice = signal<string | undefined>(undefined);
const NOTICE_MS = 6000;
let noticeTimer: ReturnType<typeof setTimeout> | undefined;

export function showNotice(message: string): void {
  clearTimeout(noticeTimer);
  notice.value = message;
  noticeTimer = setTimeout(() => (notice.value = undefined), NOTICE_MS);
}

/**
 * Why a download failed, for the user. In a browser, audio can only be read
 * from hosts that allow cross-origin requests; a refusal looks the same as
 * any failed request, so being online is what tells the two apart.
 */
function downloadFailure(): string {
  if (!navigator.onLine) return "Couldn’t download. Check your connection.";
  return isNative
    ? "Couldn’t download this episode."
    : "Downloads not supported for this podcast.";
}

const isSubscribed = (showId: string) => subscriptions.ids.value.has(showId);

/** Keeps a subscribed show's episodes, and what its feed says about it. */
function persist(show: Show, feed?: Feed): void {
  const list = catalog.value.get(show.id);
  if (list) void store.set(feedKey(show.id), list);
  const saved = savedShows.value.get(show.id);
  if (saved && feed) {
    saveShow(show.id, {
      ...saved,
      description: saved.description ?? feed.description,
      descriptionNotes: feed.descriptionNotes ?? saved.descriptionNotes,
      author: saved.author ?? feed.author,
    });
  }
}

/**
 * Loads a show's feed into the episode catalog (and onto the device, if
 * subscribed). `fresh` skips this session's copy to get the latest.
 *
 * For a subscribed show, episodes that weren't in the copy on the device
 * have come out since it was made: they go in the Inbox, marked new.
 */
export async function loadShowFeed(
  show: Show,
  { fresh = false } = {},
): Promise<Feed> {
  if (!show.feedUrl) throw new Error(`${show.name} has no feed`);
  const feed = await loadFeed(show.feedUrl, show.id, { fresh });
  const kept = catalog.value.get(show.id);
  setCatalog(show.id, feed.episodes);
  if (isSubscribed(show.id)) {
    if (kept) addToInbox(notYetKept(kept, listOf(show.id)));
    persist(show, feed);
  }
  return feed;
}

/** A show's episodes as the catalog has them (with any progress made). */
const listOf = (showId: string) => catalog.value.get(showId) ?? [];

/**
 * Fetches the latest episodes of every subscribed show. Resolves once
 * another refresh may be started (see `refreshCooling`).
 */
export async function refreshSubscriptions(): Promise<void> {
  if (refreshing.value || refreshCooling.value) return;
  const started = Date.now();
  refreshing.value = true;
  refreshCooling.value = true;
  refreshNote.value = undefined;
  const shows = [...savedShows.value.values()].filter((s) =>
    s.feedUrl && isSubscribed(s.id)
  );
  const results = await Promise.allSettled(
    shows.map((s) => loadShowFeed(s, { fresh: true })),
  );
  const failed = results.filter((r) => r.status === "rejected").length;
  if (failed) {
    console.warn("Feeds failed to refresh", results);
    refreshNote.value = failed === shows.length
      ? "Couldn’t refresh. Check your connection."
      : `Couldn’t refresh ${failed} of ${shows.length} shows.`;
  }
  // Good news needn't stay: it goes when the button comes back.
  const refreshed = !failed && shows.length > 0;
  if (refreshed) refreshNote.value = "All shows refreshed.";
  refreshing.value = false;
  await pause(Math.max(
    started + REFRESH_COOLDOWN_MS - Date.now(),
    refreshed ? REFRESHED_NOTE_MIN_MS : 0,
  ));
  if (refreshed) refreshNote.value = undefined;
  refreshCooling.value = false;
}

/**
 * Subscribes to or unsubscribes from `show`. Directory shows are saved (or
 * forgotten) along with their episode list and cover images, so "Your shows"
 * and the Inbox can list them offline.
 *
 * Subscribing puts only the show's recent episodes in the Inbox (see
 * `releasedRecently`); unsubscribing takes the show's episodes out.
 */
export function toggleSubscription(show: Show): void {
  const adding = !isSubscribed(show.id);
  subscriptions.toggle(show.id);
  if (isSampleShow(show.id)) return; // made up: nothing to keep
  if (!adding) {
    removeFromInbox(listOf(show.id));
    saveShow(show.id, undefined);
    void store.del(feedKey(show.id));
    void dropArtwork(show);
    return;
  }
  saveShow(show.id, show);
  void keepArtwork(show);
  const subscribedAt = Date.now();
  const bringIn = () => {
    // Unless unsubscribed again while the feed was loading.
    if (!isSubscribed(show.id)) return;
    addToInbox(releasedRecently(listOf(show.id), subscribedAt));
  };
  if (catalog.value.has(show.id)) {
    persist(show);
    bringIn();
  } else {
    loadShowFeed(show).then(bringIn).catch((err) =>
      console.warn("Feed failed to load", show.feedUrl, err)
    );
  }
}

function setDownloading(id: string, fraction: number | undefined): void {
  const next = new Map(downloading.value);
  if (fraction === undefined) next.delete(id);
  else next.set(id, fraction);
  downloading.value = next;
}

/**
 * The download button: saves an episode's whole audio file to the device,
 * or removes it if it's already saved.
 */
export async function toggleDownload(e: Episode): Promise<void> {
  if (!e.audioUrl) return downloads.toggle(e.id); // sample episode: a flag
  if (downloading.value.has(e.id) || pendingDownloads.value.has(e.id)) return;
  if (savedAudio.value.has(e.id)) return dropEpisode(e.id);
  setDownloading(e.id, 0);
  try {
    await ChunkStream.download(
      { id: e.id, url: e.audioUrl, durationHint: e.minutes * 60 },
      (fraction) => setDownloading(e.id, fraction),
    );
  } catch (err) {
    console.warn("Download failed", e.audioUrl, err);
    showNotice(downloadFailure());
  } finally {
    setDownloading(e.id, undefined);
  }
}

function setPending(id: string, waiting: boolean): void {
  const next = new Set(pendingDownloads.value);
  if (waiting) next.add(id);
  else next.delete(id);
  pendingDownloads.value = next;
}

/**
 * Saves several episodes to the device, one after another. Those waiting
 * their turn are in `pendingDownloads` until their download starts.
 */
export async function downloadAll(list: Episode[]): Promise<void> {
  const wanted = list.filter((e) =>
    !savedIds.value.has(e.id) && !downloading.value.has(e.id) &&
    !pendingDownloads.value.has(e.id)
  );
  for (const e of wanted) setPending(e.id, true);
  for (const e of wanted) {
    setPending(e.id, false);
    await toggleDownload(e);
  }
}
