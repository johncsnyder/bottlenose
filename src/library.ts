/**
 * The user's library: subscribing, keeping subscribed shows' episode lists
 * on the device (so the Inbox and show pages work offline), refreshing them
 * from their feeds, and downloading episodes.
 */
import { signal } from "@preact/signals";
import { dropAdMarks, findAdMarks } from "./ad_marks.ts";
import { dropTranscript, loadTranscript } from "./transcripts.ts";
import { announce } from "./episode_notices.ts";
import { dropArtwork, keepArtwork } from "./artwork_cache.ts";
import { dropEpisode } from "./audio_cache.ts";
import { filesBacked } from "./audio_files.ts";
import { ChunkStream } from "./audio_stream.ts";
import { type Episode, notYetKept, releasedRecently } from "./episodes.ts";
import { dropCheck, type Feed, keepCheck, loadFeed } from "./feed.ts";
import { isNative } from "./net.ts";
import type { Show } from "./shows.ts";
import {
  addToInbox,
  catalog,
  downloading,
  feedKey,
  findEpisode,
  inboxIds,
  notify,
  pendingDownloads,
  removeFromInbox,
  savedAudio,
  savedShows,
  saveShow,
  setCatalog,
  subscriptions,
} from "./state.ts";
import * as store from "./store.ts";

/** True while the subscribed shows' feeds are being fetched. */
export const refreshing = signal(false);
const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));

const REFRESHED_KEY = "refreshedAt";
/** When the last refresh finished (ms; 0 if there hasn't been one). */
export const refreshedAt = signal(0);

/** How long the notice of how a refresh went shows. */
const REFRESH_NOTICE_MS = 4000;
/**
 * A refresh is seen to run for at least this long, however soon the feeds
 * answer: long enough for its ring to go round once.
 */
const REFRESH_SHOWN_MS = 1000;

/** Something the user can do about a notice while it shows ("Undo"). */
export interface NoticeAction {
  label: string;
  run: () => void;
}

/**
 * A short message for the user, shown for a few seconds (ui/toast.tsx),
 * with at most one thing to do about it.
 */
export const notice = signal<
  { message: string; action?: NoticeAction } | undefined
>(undefined);
export const NOTICE_MS = 6000;
let noticeTimer: ReturnType<typeof setTimeout> | undefined;

export function showNotice(
  message: string,
  ms = NOTICE_MS,
  action?: NoticeAction,
): void {
  clearTimeout(noticeTimer);
  notice.value = { message, action };
  noticeTimer = setTimeout(() => (notice.value = undefined), ms);
}

/** Takes the notice away before its time is up. */
export function dismissNotice(): void {
  clearTimeout(noticeTimer);
  notice.value = undefined;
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
    const next = {
      ...saved,
      description: saved.description ?? feed.description,
      descriptionNotes: feed.descriptionNotes ?? saved.descriptionNotes,
      author: saved.author ?? feed.author,
      // A show imported from a file (transfer.ts) comes without a cover.
      artworkUrl: saved.artworkUrl ?? feed.image,
    };
    saveShow(show.id, next);
    if (!saved.artworkUrl && feed.image) void keepArtwork(next);
  }
}

/**
 * Loads a show's feed into the episode catalog (and onto the device, if
 * subscribed). `fresh` skips this session's copy to get the latest.
 *
 * For a subscribed show, episodes that weren't in the copy on the device
 * have come out since it was made: they go in the Inbox, marked new.
 *
 * Feeds are taken in one at a time (see `loadFeed`), so refreshing many
 * shows together doesn't hold the app up for long at a stretch.
 */
export function loadShowFeed(
  show: Show,
  { fresh = false } = {},
): Promise<Feed> {
  if (!show.feedUrl) {
    return Promise.reject(new Error(`${show.name} has no feed`));
  }
  return loadFeed(show.feedUrl, show.id, {
    fresh,
    known: () => catalog.value.get(show.id),
    then(feed) {
      if (feed.unchanged) return; // the episodes held are the feed's
      const kept = catalog.value.get(show.id);
      setCatalog(show.id, feed.episodes);
      if (isSubscribed(show.id)) {
        if (kept) addToInbox(notYetKept(kept, listOf(show.id)));
        persist(show, feed);
        keepCheck(show.id, feed);
      }
    },
  });
}

/** A show's episodes as the catalog has them (with any progress made). */
const listOf = (showId: string) => catalog.value.get(showId) ?? [];

/**
 * Fetches the latest episodes of every subscribed show. One asked for while
 * another is running is left to that one. With `quiet`, nothing is said of
 * how it went (a refresh the app made by itself: auto_refresh.ts).
 */
export async function refreshSubscriptions(
  { quiet = false } = {},
): Promise<void> {
  if (refreshing.value) return;
  refreshing.value = true;
  const began = Date.now();
  const before = inboxIds.ids.value;
  const shows = [...savedShows.value.values()].filter((s) =>
    s.feedUrl && isSubscribed(s.id)
  );
  const results = await Promise.allSettled(
    shows.map((s) => loadShowFeed(s, { fresh: true })),
  );
  // The episodes this refresh has brought into the Inbox.
  void announce(
    [...inboxIds.ids.value].filter((id) => !before.has(id))
      .map(findEpisode).filter((e): e is Episode => !!e),
  );
  await pause(REFRESH_SHOWN_MS - (Date.now() - began));
  const failed = results.filter((r) => r.status === "rejected").length;
  // How it went, as a passing notice (unless nobody asked for it).
  if (failed) console.warn("Feeds failed to refresh", results);
  if (quiet) {
    // Nothing said.
  } else if (failed) {
    showNotice(
      failed === shows.length
        ? "Couldn’t refresh. Check your connection."
        : `Couldn’t refresh ${failed} of ${shows.length} shows.`,
      REFRESH_NOTICE_MS,
    );
  } else if (shows.length > 0) {
    showNotice("All shows refreshed.", REFRESH_NOTICE_MS);
  }
  // Done, as far as when the next is due: unless none of it got through.
  if (shows.length === 0 || failed < shows.length) {
    refreshedAt.value = Date.now();
    void store.set(REFRESHED_KEY, refreshedAt.value);
  }
  refreshing.value = false;
}

/** Reads when the last refresh was. Call once, as the app starts. */
export async function loadRefreshedAt(): Promise<void> {
  refreshedAt.value = await store.get<number>(REFRESHED_KEY) ?? 0;
}

/**
 * Subscribes to or unsubscribes from `show`. Directory shows are saved (or
 * forgotten) along with their episode list and cover images, so "Your shows"
 * and the Inbox can list them offline.
 *
 * Subscribing puts only the show's recent episodes in the Inbox (see
 * `releasedRecently`), and turns its bell on; unsubscribing takes the show's
 * episodes out.
 */
export function toggleSubscription(show: Show): void {
  const adding = !isSubscribed(show.id);
  subscriptions.toggle(show.id);
  // Its bell starts on: new episodes are told of, until it's turned off.
  if (adding) notify.add([show.id]);
  else notify.remove([show.id]);
  if (!adding) {
    removeFromInbox(listOf(show.id));
    saveShow(show.id, undefined);
    void store.del(feedKey(show.id));
    dropCheck(show.id);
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
 * How many downloads run at once. More wait their turn (`pendingDownloads`).
 * Few, where each one's audio is handled on the thread that draws the app:
 * every download running makes the app that much slower to the touch. More
 * where native code does the downloading (audio_files.ts).
 */
export const MAX_DOWNLOADS = filesBacked ? 5 : 2;

/** Episodes waiting their turn to download, first in first. */
const waitingToDownload: Episode[] = [];
/** How many downloads are running. */
let running = 0;

/** Starts downloads from the line, up to as many as may run at once. */
function startWaiting(): void {
  while (running < MAX_DOWNLOADS && waitingToDownload.length) {
    const e = waitingToDownload.shift()!;
    // Unless cancelled while it waited.
    if (!pendingDownloads.value.has(e.id)) continue;
    setPending(e.id, false);
    running++;
    void download(e).finally(() => {
      running--;
      startWaiting();
    });
  }
}

/** Puts an episode in the line to download, unless it's in hand already. */
function enqueueDownload(e: Episode): void {
  if (
    !e.audioUrl || savedAudio.value.has(e.id) ||
    downloading.value.has(e.id) || pendingDownloads.value.has(e.id)
  ) {
    return;
  }
  setPending(e.id, true);
  waitingToDownload.push(e);
}

/** Downloads one episode's whole audio file to the device. */
async function download(e: Episode): Promise<void> {
  if (!e.audioUrl) return;
  setDownloading(e.id, 0);
  const stop = new AbortController();
  stops.set(e.id, stop);
  try {
    await ChunkStream.download(
      { id: e.id, url: e.audioUrl, durationHint: e.minutes * 60 },
      (fraction) => setDownloading(e.id, fraction),
      stop.signal,
    );
    // The file is new: any ads in it are where this copy has them.
    void findAdMarks(e, true);
    // Its transcript is kept with it, to be read without the network.
    void loadTranscript(e, true);
  } catch (err) {
    if (stop.signal.aborted) {
      // Cancelled: what had been fetched of it goes too.
      await dropEpisode(e.id).catch(() => {});
    } else {
      console.warn("Download failed", e.audioUrl, err);
      showNotice(downloadFailure());
    }
  } finally {
    stops.delete(e.id);
    setDownloading(e.id, undefined);
  }
}

/**
 * The download button: saves an episode's whole audio file to the device
 * (when its turn comes: see `MAX_DOWNLOADS`), removes it if it's already
 * saved, or cancels the download if it's under way or waiting its turn.
 */
export async function toggleDownload(e: Episode): Promise<void> {
  if (!e.audioUrl) return; // nothing to download
  if (downloading.value.has(e.id) || pendingDownloads.value.has(e.id)) {
    return cancelDownload(e.id);
  }
  if (savedAudio.value.has(e.id)) {
    dropAdMarks(e.id);
    dropTranscript(e.id);
    await dropEpisode(e.id);
    return;
  }
  enqueueDownload(e);
  startWaiting();
}

/**
 * Takes an episode's audio off the device, if it's there, and stops its
 * download if one is under way (or waiting its turn).
 */
export async function removeDownload(e: Episode): Promise<void> {
  if (!e.audioUrl) return;
  cancelDownload(e.id);
  if (!savedAudio.value.has(e.id)) return;
  dropAdMarks(e.id);
  dropTranscript(e.id);
  await dropEpisode(e.id);
}

/** The ways to stop the downloads that are running, by episode id. */
const stops = new Map<string, AbortController>();

/**
 * Cancels an episode's download: one that's running is stopped (and what it
 * had fetched removed), one waiting its turn is taken out of the line.
 */
export function cancelDownload(episodeId: string): void {
  setPending(episodeId, false);
  const at = waitingToDownload.findIndex((e) => e.id === episodeId);
  if (at >= 0) waitingToDownload.splice(at, 1);
  stops.get(episodeId)?.abort();
}

function setPending(id: string, waiting: boolean): void {
  const next = new Set(pendingDownloads.value);
  if (waiting) next.add(id);
  else next.delete(id);
  pendingDownloads.value = next;
}

/**
 * Saves several episodes to the device, in the order given, as many at a
 * time as may run at once. Those waiting their turn are in
 * `pendingDownloads` until their download starts.
 */
export function downloadAll(list: Episode[]): void {
  list.forEach(enqueueDownload);
  startWaiting();
}
