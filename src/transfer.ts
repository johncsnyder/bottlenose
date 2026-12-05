/**
 * Taking the user's data out of the app as a file, and bringing it in from
 * one. Two kinds of file, each with a page under More:
 *
 * - OPML (opml.ts): the list of subscriptions, which other podcast apps
 *   read and write. The way to move between apps.
 * - A backup (backup.ts): the subscriptions and what's been done with their
 *   episodes, the queue, and the settings. The way to move Bottlenose to another
 *   device, or to keep a copy.
 */
import { Capacitor } from "@capacitor/core";
import { Directory, Encoding, Filesystem } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";
import { computed, type Signal, signal } from "@preact/signals";
import { keepArtwork } from "./artwork_cache.ts";
import { dropEpisode } from "./audio_cache.ts";
import {
  type Backup,
  BackupError,
  type BackupShow,
  parseBackup,
  SCHEMA,
  toBackupXml,
} from "./backup.ts";
import { placeholderArt, searchPodcasts } from "./directory.ts";
import { pluralize } from "./episodes.ts";
import { loadFeed } from "./feed.ts";
import { loadShowFeed, toggleSubscription } from "./library.ts";
import { pushView } from "./nav.ts";
import { type OpmlFeed, parseOpml, toOpml } from "./opml.ts";
import {
  cue,
  eject,
  nowPlaying,
  setSpeed,
  speed,
  upNextList,
} from "./player.ts";
import type { Show } from "./shows.ts";
import {
  addedAt,
  allProgress,
  archived,
  favorites,
  findEpisode,
  inboxIds,
  notify,
  queue,
  replaceProgress,
  savedAudio,
  savedShows,
  saveShow,
  setAddedAt,
  subscriptions,
} from "./state.ts";
import { setTheme, theme } from "./theme.ts";
import { VERSION } from "./version.ts";

/** One of the two pages, and what's going on in it. */
interface Section {
  open: Signal<boolean>;
  /** A file being taken in: how many of its shows have been dealt with. */
  busy: Signal<{ done: number; total: number } | undefined>;
  /** How the last thing done on the page went, to show on it. */
  result: Signal<string | undefined>;
}

const section = (): Section => ({
  open: signal(false),
  busy: signal(undefined),
  result: signal(undefined),
});

/** "Backup & restore": the app's own backups. */
export const backupSection = section();
/** "OPML import & export": subscriptions as OPML. */
export const opmlSection = section();

/** Opens one of the pages (over More). */
export function openTransfer(s: Section): void {
  if (s.open.value) return;
  s.result.value = undefined;
  pendingRestore.value = undefined;
  s.open.value = true;
  pushView(() => (s.open.value = false));
}

/** The subscribed shows that have a feed, which is what a file can carry. */
const subscribed = computed((): Show[] =>
  [...savedShows.value.values()].filter((s) =>
    s.feedUrl && subscriptions.ids.value.has(s.id)
  )
);
/** How many shows there are to export or back up. */
export const showCount = computed(() => subscribed.value.length);

/**
 * One address for a feed however it's written: without the scheme, "www."
 * or a closing slash, and in lower case.
 */
function sameFeed(url: string): string {
  return url.trim().toLowerCase().replace(/^https?:\/\//, "")
    .replace(/^www\./, "").replace(/\/+$/, "");
}

/**
 * Gives the user a file the app has made. The Android app hands it to the
 * share sheet (to save, send, or open in another app); a browser downloads
 * it. False if the user backed out.
 */
async function giveFile(
  name: string,
  text: string,
  type: string,
  title: string,
): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) {
    const url = URL.createObjectURL(new Blob([text], { type }));
    const link = document.createElement("a");
    link.href = url;
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    return true;
  }
  const { uri } = await Filesystem.writeFile({
    path: name,
    data: text,
    directory: Directory.Cache,
    encoding: Encoding.UTF8,
  });
  try {
    await Share.share({ title, files: [uri], dialogTitle: title });
    return true;
  } catch (err) {
    // Closing the share sheet without choosing anything isn't a failure.
    if (/cancel|abort/i.test(String((err as Error)?.message ?? err))) {
      return false;
    }
    throw err;
  }
}

/** Writes the subscriptions to an OPML file. */
export async function exportSubscriptions(): Promise<void> {
  const shows = subscribed.value;
  if (shows.length === 0) return;
  const xml = toOpml(
    shows.map((s) => ({ name: s.name, feedUrl: s.feedUrl! })),
  );
  try {
    const given = await giveFile(
      "bottlenose-subscriptions.opml",
      xml,
      "text/x-opml",
      "Export subscriptions",
    );
    if (given) {
      opmlSection.result.value = `Exported ${pluralize(shows.length, "show")}.`;
    }
  } catch (err) {
    console.warn("Export failed", err);
    opmlSection.result.value = "Couldn’t export your subscriptions.";
  }
}

/** Set once the directory stops answering, so the rest don't wait on it. */
let directoryDown = false;

/**
 * The show a feed in the file stands for. The podcast directory's own entry
 * if it has one for this feed (found by name), so the show has its cover and
 * category and is the same show as in Search and Explore. Otherwise one made
 * from the file, which its feed fills in as it loads.
 */
async function showFor(feed: OpmlFeed): Promise<Show> {
  if (feed.name && !directoryDown) {
    try {
      const found = await searchPodcasts(feed.name, { limit: 10 });
      const match = found.find((s) =>
        s.feedUrl && sameFeed(s.feedUrl) === sameFeed(feed.feedUrl)
      );
      if (match) return match;
    } catch (err) {
      // Offline, or asked too often: carry on without it.
      console.info("Directory lookups stopped:", err);
      directoryDown = true;
    }
  }
  const name = feed.name ?? new URL(feed.feedUrl).hostname;
  return {
    id: `feed:${feed.feedUrl}`,
    name,
    category: "Podcast",
    feedUrl: feed.feedUrl,
    art: placeholderArt(name),
  };
}

/** "3 couldn't be reached, and have no episodes yet.", or nothing. */
const unreached = (failed: number) =>
  failed
    ? `${failed} couldn’t be reached, and ${
      failed === 1 ? "has" : "have"
    } no episodes yet.`
    : "";

/** Subscribes to the shows in an OPML file that aren't subscribed already. */
export async function importSubscriptions(file: Blob): Promise<void> {
  const { busy, result } = opmlSection;
  if (busy.value) return;
  result.value = undefined;
  let feeds: OpmlFeed[];
  try {
    feeds = parseOpml(await file.text());
  } catch {
    result.value = "That isn’t an OPML file.";
    return;
  }
  if (feeds.length === 0) {
    result.value = "No podcasts found in that file.";
    return;
  }
  const have = new Set(subscribed.value.map((s) => sameFeed(s.feedUrl!)));
  directoryDown = false;
  let added = 0;
  let failed = 0;
  busy.value = { done: 0, total: feeds.length };
  for (const [i, feed] of feeds.entries()) {
    if (!have.has(sameFeed(feed.feedUrl))) {
      const show = await showFor(feed);
      // The directory's entry may be one already subscribed to, by another
      // address for its feed.
      if (!subscriptions.ids.value.has(show.id)) {
        toggleSubscription(show);
        added++;
        // One show at a time: wait for the feed that subscribing asked for.
        await loadFeed(show.feedUrl!, show.id).catch(() => failed++);
      }
      have.add(sameFeed(feed.feedUrl));
    }
    busy.value = { done: i + 1, total: feeds.length };
  }
  busy.value = undefined;
  const already = feeds.length - added;
  result.value = [
    added ? `Added ${pluralize(added, "show")}.` : "Nothing new to add.",
    already
      ? `${already} ${already === 1 ? "was" : "were"} already in your shows.`
      : "",
    unreached(failed),
  ].filter(Boolean).join(" ");
}

/** What the app holds now, as a backup. */
async function gather(): Promise<Backup> {
  const progress = await allProgress();
  // Each queued episode's place, from 1 for the next to play.
  const place = new Map(upNextList.value.map((e, i) => [e.id, i + 1]));
  const inPlayer = nowPlaying.value?.id;
  // Every episode with something to remember, under its show.
  const ids = new Set([
    ...place.keys(),
    ...(inPlayer ? [inPlayer] : []),
    ...inboxIds.ids.value,
    ...addedAt.value.keys(),
    ...archived.ids.value,
    ...favorites.ids.value,
    ...Object.keys(progress).filter((id) => progress[id] > 0),
  ]);
  const shows = subscribed.value.map((show): BackupShow => {
    const prefix = `${show.id}|`;
    return {
      id: show.id,
      name: show.name,
      feedUrl: show.feedUrl!,
      category: show.category,
      author: show.author,
      artworkUrl: show.artworkUrl,
      artworkUrlSmall: show.artworkUrlSmall,
      notify: notify.ids.value.has(show.id),
      episodes: [...ids].filter((id) => id.startsWith(prefix)).map((id) => ({
        id: id.slice(prefix.length),
        title: findEpisode(id)?.title,
        inbox: inboxIds.ids.value.has(id),
        added: addedAt.value.has(id)
          ? new Date(addedAt.value.get(id)!)
          : undefined,
        archived: archived.ids.value.has(id),
        favorite: favorites.ids.value.has(id),
        progress: progress[id] ?? 0,
        queue: place.get(id),
        player: id === inPlayer,
      })),
    };
  });
  return {
    schema: SCHEMA,
    app: VERSION,
    created: new Date(),
    settings: { theme: theme.value, speed: speed.value },
    shows,
  };
}

/** Writes a backup file. */
export async function backUp(): Promise<void> {
  const { result } = backupSection;
  result.value = undefined;
  try {
    const backup = await gather();
    const day = backup.created.toISOString().slice(0, 10);
    const given = await giveFile(
      `bottlenose-backup-${day}.xml`,
      toBackupXml(backup),
      "application/xml",
      "Back up Bottlenose",
    );
    if (given) {
      result.value = `Backed up ${pluralize(backup.shows.length, "show")}.`;
    }
  } catch (err) {
    console.warn("Backup failed", err);
    result.value = "Couldn’t make a backup.";
  }
}

/** A backup chosen to restore, until the user says to go ahead (or not). */
export const pendingRestore = signal<Backup | undefined>(undefined);

/** A backup file was chosen: reads it, and asks before restoring it. */
export async function chooseRestore(file: Blob): Promise<void> {
  const { busy, result } = backupSection;
  if (busy.value) return;
  result.value = undefined;
  pendingRestore.value = undefined;
  try {
    pendingRestore.value = parseBackup(await file.text());
  } catch (err) {
    result.value = err instanceof BackupError
      ? err.message
      : "Couldn’t read that file.";
  }
}

/** What restoring `backup` will do, to ask the user about. */
export function restoreQuestion(backup: Backup): string {
  const which = backup.created.getTime() > 0
    ? `your backup from ${
      backup.created.toLocaleDateString(undefined, { dateStyle: "medium" })
    }`
    : "this backup";
  return `Restore ${which}? This will replace all your existing app data.`;
}

export function cancelRestore(): void {
  pendingRestore.value = undefined;
}

/**
 * Restores the chosen backup in place of what the app holds, all of which
 * goes: the shows subscribed to become the backup's, as do what's in the
 * Inbox, new, archived or a favorite, how far each episode has been played,
 * the queue, the episode in the player (not playing), and the settings. The
 * downloads of shows no longer subscribed to are removed.
 */
export async function restore(): Promise<void> {
  const { busy, result } = backupSection;
  const backup = pendingRestore.value;
  if (!backup || busy.value) return;
  pendingRestore.value = undefined;
  result.value = undefined;
  busy.value = { done: 0, total: 0 };

  eject();
  // A show here already may go by another id (one from an OPML file, say).
  const here = new Map(subscribed.value.map((s) => [sameFeed(s.feedUrl!), s]));
  const local = (saved: BackupShow) =>
    subscriptions.ids.value.has(saved.id)
      ? saved.id
      : here.get(sameFeed(saved.feedUrl))?.id;
  const kept = new Set(backup.shows.map(local));
  for (const show of subscribed.value) {
    if (kept.has(show.id)) continue;
    for (const id of savedAudio.value) {
      if (id.startsWith(`${show.id}|`)) void dropEpisode(id);
    }
    toggleSubscription(show); // unsubscribes
  }

  const fresh: Show[] = [];
  const sets = { inbox: [], archived: [], favorite: [] } as Record<
    "inbox" | "archived" | "favorite",
    string[]
  >;
  // When each episode was put in the Inbox, of those it says for.
  const added = new Map<string, number>();
  const wantNotice: string[] = [];
  const queued: { id: string; place: number }[] = [];
  let inPlayer: string | undefined;
  const progress: Record<string, number> = {};
  for (const saved of backup.shows) {
    let id = local(saved);
    if (!id) {
      id = saved.id;
      const show: Show = {
        id,
        name: saved.name,
        category: saved.category ?? "Podcast",
        author: saved.author,
        feedUrl: saved.feedUrl,
        artworkUrl: saved.artworkUrl,
        artworkUrlSmall: saved.artworkUrlSmall,
        art: placeholderArt(saved.name),
      };
      saveShow(id, show);
      subscriptions.add([id]);
      void keepArtwork(show);
      fresh.push(show);
    }
    if (saved.notify) wantNotice.push(id);
    for (const e of saved.episodes) {
      const episode = `${id}|${e.id}`;
      for (const key of ["inbox", "archived", "favorite"] as const) {
        if (e[key]) sets[key].push(episode);
      }
      // Nothing archived is new (see `toggleArchived`), nor out of the Inbox.
      if (e.added && e.inbox && !e.archived) {
        added.set(episode, e.added.getTime());
      }
      if (e.progress) progress[episode] = e.progress;
      if (e.queue) queued.push({ id: episode, place: e.queue });
      if (e.player) inPlayer = episode;
    }
  }
  notify.set(wantNotice);
  // The set runs from last to play to first.
  queue.set(queued.sort((a, b) => b.place - a.place).map((q) => q.id));
  inboxIds.set(sets.inbox);
  archived.set(sets.archived);
  favorites.set(sets.favorite);
  setAddedAt(added);
  replaceProgress(progress);
  const { theme: savedTheme, speed: savedSpeed } = backup.settings;
  if (
    savedTheme === "system" || savedTheme === "light" || savedTheme === "dark"
  ) setTheme(savedTheme);
  if (savedSpeed) setSpeed(savedSpeed);

  // The new shows' episodes, from their feeds, one show at a time.
  let failed = 0;
  busy.value = { done: 0, total: fresh.length };
  for (const [i, show] of fresh.entries()) {
    await loadShowFeed(show).catch(() => failed++);
    busy.value = { done: i + 1, total: fresh.length };
  }
  // Now that its show's episodes are here.
  const playerEpisode = findEpisode(inPlayer);
  if (playerEpisode) cue(playerEpisode);
  busy.value = undefined;
  result.value = [
    `Restored ${pluralize(backup.shows.length, "show")}.`,
    unreached(failed),
  ].filter(Boolean).join(" ");
}
