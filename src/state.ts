/**
 * App-wide state as Preact signals. Components that read `.value` re-render
 * automatically when it changes. Playback state lives in player.ts.
 */
import { computed, type Signal, signal } from "@preact/signals";
import { dropUnfinished, watchSaved } from "./audio_cache.ts";
import { loadArtwork, withLocalArtwork } from "./artwork_cache.ts";
import { type Episode, type Filter, isStarted } from "./episodes.ts";
import { type Show, SHOW_SORTS, type ShowSort } from "./shows.ts";
import * as store from "./store.ts";

export type Tab = "home" | "queue" | "inbox" | "shows" | "more";

export const tab = signal<Tab>("inbox");

/** Shows tab: search text, Explore category, and whether "See all" is open. */
export const showsQuery = signal("");
export const exploreCategory = signal("All");
export const exploreOpen = signal(false);

const SHOWS_SORT_KEY = "showsSort";

function savedShowsSort(): ShowSort {
  try {
    const value = localStorage.getItem(SHOWS_SORT_KEY);
    return SHOW_SORTS.find((s) => s.id === value)?.id ?? "updated";
  } catch {
    return "updated"; // storage is off limits (private browsing, say)
  }
}

/** The order "Your shows" is listed in: kept from one visit to the next. */
export const showsSort = signal<ShowSort>(savedShowsSort());

export function setShowsSort(sort: ShowSort): void {
  showsSort.value = sort;
  try {
    localStorage.setItem(SHOWS_SORT_KEY, sort);
  } catch {
    // Not kept, then: it lasts until the app is closed.
  }
}

/** The show whose page is open (see openShow in show_detail.tsx). */
export const detailShow = signal<Show | undefined>(undefined);
/** The episode whose page is open (see openEpisode in episode_detail.tsx). */
export const detailEpisodeId = signal<string | undefined>(undefined);

/**
 * Inbox episodes that don't come from a feed: none, unless sample data was
 * added (see `installSamples`).
 */
export const episodes = signal<Episode[]>([]);
export const filter = signal<Filter>("all");

/** The Inbox shows episodes this recent until the user scrolls for more. */
export const INBOX_DAYS = 14;
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Other known episodes by show id: episodes loaded from feeds (and sample
 * back catalogs). Show pages list these along with the show's Inbox episodes.
 */
export const catalog = signal<ReadonlyMap<string, Episode[]>>(new Map());

/** Shows to suggest under Explore on the Shows tab; empty hides it. */
export const featured = signal<Show[]>([]);

/** Inbox badge: the Inbox's episodes that are new. */
export const newCount = computed(() =>
  inbox.value.filter((e) => newIds.value.has(e.id)).length
);

/**
 * A set of ids saved to IndexedDB under `key`. Iteration order is most
 * recently added first.
 */
function persistedSet(key: string) {
  const ids: Signal<ReadonlySet<string>> = signal(new Set());
  return {
    ids,
    toggle(id: string): void {
      const next = ids.value.has(id)
        ? new Set([...ids.value].filter((x) => x !== id))
        : new Set([id, ...ids.value]);
      ids.value = next;
      void store.set(key, [...next]);
    },
    /** Adds those of `more` that aren't in the set yet. */
    add(more: string[]): void {
      const added = more.filter((id) => !ids.value.has(id));
      if (!added.length) return;
      ids.value = new Set([...added, ...ids.value]);
      void store.set(key, [...ids.value]);
    },
    /** Removes those of `gone` that are in the set. */
    remove(gone: string[]): void {
      if (!gone.some((id) => ids.value.has(id))) return;
      const drop = new Set(gone);
      ids.value = new Set([...ids.value].filter((id) => !drop.has(id)));
      void store.set(key, [...ids.value]);
    },
    /** Replaces the set with `next`, in that order. */
    set(next: string[]): void {
      ids.value = new Set(next);
      void store.set(key, [...ids.value]);
    },
    /** Reads the saved set; false if nothing has been saved yet. */
    async load(): Promise<boolean> {
      const saved = await store.get<string[]>(key);
      if (saved) ids.value = new Set(saved);
      return !!saved;
    },
  };
}

export const downloads = persistedSet("downloaded");
export const favorites = persistedSet("favorites");
/** Episodes put away: hidden from the Inbox except under "Archived". */
export const archived = persistedSet("archived");
/**
 * Feed episodes that are in the Inbox. Subscribing puts a show's recent
 * episodes in, and each refresh adds the ones that have come out since (see
 * library.ts); the rest of a show's episodes are only on its page.
 */
export const inboxIds = persistedSet("inbox");

/**
 * The time (ms), for what depends on it (which episodes are new). It moves
 * on once `startClock` has been called.
 */
export const clock = signal(Date.now());

/** Keeps `clock` right: each minute, and as the app comes back into view. */
export function startClock(): void {
  const tick = () => (clock.value = Date.now());
  setInterval(tick, 60_000);
  document.addEventListener("visibilitychange", tick);
}

const ADDED_KEY = "inboxAdded";
/**
 * When each episode was last put in the Inbox (ms), by episode id: kept
 * while it may be new, which is until it's played or archived (see
 * `markSeen`), or taken out again.
 */
export const addedAt = signal<ReadonlyMap<string, number>>(new Map());

/** Replaces what is known of when episodes were put in the Inbox. */
export function setAddedAt(next: ReadonlyMap<string, number>): void {
  addedAt.value = next;
  void store.set(ADDED_KEY, Object.fromEntries(next));
}

/** Changes `addedAt` by what `change` does to a copy of it. */
function changeAddedAt(change: (next: Map<string, number>) => void): void {
  const next = new Map(addedAt.value);
  change(next);
  setAddedAt(next);
}

/**
 * The episodes that are new: those put in the Inbox in the last 24 hours,
 * and not played or archived since.
 */
export const newIds = computed((): ReadonlySet<string> => {
  const since = clock.value - DAY_MS;
  return new Set(
    [...addedAt.value].filter(([, at]) => at > since).map(([id]) => id),
  );
});

/**
 * Puts feed episodes in the Inbox. Those that weren't in it are noted as put
 * in at `at` (so, new for a day), unless already started.
 */
export function addToInbox(list: Episode[], at = Date.now()): void {
  const fresh = list.filter((e) =>
    e.progress === 0 && !inboxIds.ids.value.has(e.id)
  );
  inboxIds.add(list.map((e) => e.id));
  if (fresh.length) {
    changeAddedAt((next) => fresh.forEach((e) => next.set(e.id, at)));
  }
}

/** Takes feed episodes out of the Inbox (their show was unsubscribed). */
export function removeFromInbox(list: Episode[]): void {
  inboxIds.remove(list.map((e) => e.id));
  if (list.some((e) => addedAt.value.has(e.id))) {
    changeAddedAt((next) => list.forEach((e) => next.delete(e.id)));
  }
}

/** An episode stops being new once it's played or archived. */
export function markSeen(id: string): void {
  if (addedAt.value.has(id)) changeAddedAt((next) => next.delete(id));
}

/** Archives an episode, or brings it back; archiving ends its being new. */
export function toggleArchived(id: string): void {
  archived.toggle(id);
  if (archived.ids.value.has(id)) markSeen(id);
}
/** Episodes lined up to play next, most recently added first. */
export const queue = persistedSet("queue");
export const subscriptions = persistedSet("subscriptions");
/** Whether the bells of older subscriptions have been turned on (once). */
const BELLS_KEY = "bellsOn";
/** Shows the user wants new-episode notifications for. */
export const notify = persistedSet("notify");

/** Feed episodes whose whole audio file is on the device. */
export const savedAudio = signal<ReadonlySet<string>>(new Set());
/** Feed episodes being downloaded, with how far along (0..1). */
export const downloading = signal<ReadonlyMap<string, number>>(new Map());
/** Feed episodes waiting their turn to download (see `downloadAll`). */
export const pendingDownloads = signal<ReadonlySet<string>>(new Set());
/** Every episode shown as saved: cached feed audio and the sample flags. */
export const savedIds = computed((): ReadonlySet<string> =>
  new Set([...downloads.ids.value, ...savedAudio.value])
);

/**
 * Shows the user added from the podcast directory, by id. The built-in sample
 * shows aren't stored here; `findShow` checks both.
 */
const SHOWS_KEY = "shows";
export const savedShows = signal<ReadonlyMap<string, Show>>(new Map());

/** Directory shows seen this session (e.g. a search result's page). */
const seenShows = new Map<string, Show>();

/** Made-up shows, by id: none unless sample data was added. */
const sampleShows = new Map<string, Show>();
export const isSampleShow = (id: string) => sampleShows.has(id);

/** Made-up shows and episodes to try the app with (see sample_data.ts). */
export interface Samples {
  /** Shows subscribed to on first launch. */
  library: Show[];
  /** Shows suggested under Explore. */
  featured: Show[];
  /** The Inbox's episodes. */
  episodes: Episode[];
  /** Older episodes, listed on show pages only. */
  catalog: Episode[];
  /** Ids of episodes marked as downloaded on first launch. */
  downloaded: string[];
}

/**
 * Fills the app with made-up shows and episodes. Call before `loadState`:
 * what the user has saved since (subscriptions, downloads) replaces the
 * first-launch choices here.
 */
export function installSamples(samples: Samples): void {
  for (const s of [...samples.library, ...samples.featured]) {
    sampleShows.set(s.id, s);
  }
  featured.value = samples.featured;
  episodes.value = samples.episodes;
  // New, as if just put in the Inbox.
  const now = Date.now();
  addedAt.value = new Map(
    samples.episodes.filter((e) => e.progress === 0).map((e) => [e.id, now]),
  );
  catalog.value = Map.groupBy(samples.catalog, (e) => e.showId);
  downloads.ids.value = new Set(samples.downloaded);
  subscriptions.ids.value = new Set(samples.library.map((s) => s.id));
}

/** Makes `show` findable by id for this session. */
export function rememberShow(show: Show): void {
  if (!isSampleShow(show.id)) seenShows.set(show.id, show);
}

export function findShow(id: string): Show | undefined {
  const show = savedShows.value.get(id) ?? seenShows.get(id) ??
    sampleShows.get(id);
  return show && withLocalArtwork(show);
}

/** The show an episode belongs to. */
export function showOf(e: Episode): Show {
  const show = findShow(e.showId);
  if (!show) throw new Error(`Unknown show ${e.showId} for episode ${e.id}`);
  return show;
}

/** Adds, replaces or (with `undefined`) removes a saved directory show. */
export function saveShow(id: string, show: Show | undefined): void {
  const next = new Map(savedShows.value);
  if (show) {
    // `artworkLocal` only means something this session: don't save it.
    const { artworkLocal: _, ...saved } = show;
    next.set(id, saved);
  } else next.delete(id);
  savedShows.value = next;
  void store.set(SHOWS_KEY, [...next.values()]);
}

/**
 * Every episode in the Inbox: the samples, and the episodes of subscribed
 * feeds that were put in it (`inboxIds`).
 */
export const inboxAll = computed((): Episode[] => {
  const fromFeeds = [...savedShows.value.keys()]
    .filter((id) => subscriptions.ids.value.has(id))
    .flatMap((id) => catalog.value.get(id) ?? [])
    .filter((e) => inboxIds.ids.value.has(e.id));
  return [...episodes.value, ...fromFeeds];
});

/** Inbox episodes out in the last `days` days, plus any new or in progress. */
export function inboxWithin(days: number, now = Date.now()): Episode[] {
  const cutoff = now - days * DAY_MS;
  return inboxAll.value.filter((e) =>
    e.publishedAt.getTime() >= cutoff || isStarted(e) ||
    newIds.value.has(e.id)
  );
}

/** The Inbox as first shown; also what the "new" badges count. */
export const inbox = computed(() => inboxWithin(INBOX_DAYS));

/** New episodes per show id, for the "Your shows" badges. */
export const newByShow = computed(() => {
  const counts = new Map<string, number>();
  for (const e of inbox.value) {
    if (!newIds.value.has(e.id)) continue;
    counts.set(e.showId, (counts.get(e.showId) ?? 0) + 1);
  }
  return counts;
});

/**
 * When each show's newest episode came out (ms), by show id: of every
 * episode known, in the Inbox or on the show's page.
 */
export const showUpdatedAt = computed(() => {
  const newest = new Map<string, number>();
  const see = (e: Episode) => {
    const at = e.publishedAt.getTime();
    if (at > (newest.get(e.showId) ?? 0)) newest.set(e.showId, at);
  };
  episodes.value.forEach(see);
  for (const list of catalog.value.values()) list.forEach(see);
  return newest;
});

/** Every episode of a show we know about (Inbox and catalog), unsorted. */
export function episodesOfShow(showId: string): Episode[] {
  const inbox = episodes.value.filter((e) => e.showId === showId);
  const ids = new Set(inbox.map((e) => e.id));
  const rest = (catalog.value.get(showId) ?? []).filter((e) => !ids.has(e.id));
  return [...inbox, ...rest];
}

const PROGRESS_KEY = "progress";
/**
 * Saved progress for every episode ever played, including catalog episodes
 * not loaded this session, so saving never drops them.
 */
let savedProgress: Record<string, number> = {};

const withProgress = (e: Episode): Episode =>
  e.id in savedProgress ? { ...e, progress: savedProgress[e.id] } : e;

/** Sets a show's episodes (from its feed), keeping any progress made. */
export function setCatalog(showId: string, list: Episode[]): void {
  // Progress from this session may be newer than what's saved.
  const current = new Map(
    (catalog.value.get(showId) ?? []).map((e) => [e.id, e.progress]),
  );
  const next = new Map(catalog.value);
  next.set(
    showId,
    list.map((e) =>
      current.has(e.id)
        ? { ...e, progress: current.get(e.id)! }
        : withProgress(e)
    ),
  );
  catalog.value = next;
}

/** Where a subscribed show's episode list is kept for offline use. */
export const feedKey = (showId: string) => `feed:${showId}`;

/** Updates one episode's played fraction (0..1), wherever it's listed. */
export function setProgress(id: string, progress: number): void {
  const update = (list: Episode[]) =>
    list.some((e) => e.id === id)
      ? list.map((e) => (e.id === id ? { ...e, progress } : e))
      : list;
  episodes.value = update(episodes.value);
  const next = new Map(catalog.value);
  let changed = false;
  for (const [showId, list] of next) {
    const updated = update(list);
    if (updated !== list) {
      next.set(showId, updated);
      changed = true;
    }
  }
  if (changed) catalog.value = next;
}

/** Saves every known episode's played fraction to IndexedDB. */
export function saveProgress(): Promise<void> {
  for (const e of [...episodes.value, ...[...catalog.value.values()].flat()]) {
    savedProgress[e.id] = e.progress;
  }
  return store.set(PROGRESS_KEY, savedProgress);
}

/** Every episode's played fraction, by id, once saved as it is now. */
export async function allProgress(): Promise<Readonly<Record<string, number>>> {
  await saveProgress();
  return savedProgress;
}

/**
 * Replaces every episode's played fraction with those given (a backup's):
 * an episode not among them is unplayed.
 */
export function replaceProgress(all: Readonly<Record<string, number>>): void {
  savedProgress = { ...all };
  const reset = (e: Episode): Episode => {
    const progress = all[e.id] ?? 0;
    return progress === e.progress ? e : { ...e, progress };
  };
  episodes.value = episodes.value.map(reset);
  catalog.value = new Map(
    [...catalog.value].map(([id, list]) => [id, list.map(reset)]),
  );
  void store.set(PROGRESS_KEY, savedProgress);
}

export function findEpisode(id: string | undefined): Episode | undefined {
  if (!id) return undefined;
  return episodes.value.find((e) => e.id === id) ??
    [...catalog.value.values()].flat().find((e) => e.id === id);
}

/**
 * For subscriptions made before the Inbox kept its own list of episodes
 * (when it showed every recent episode of a subscribed show): puts in what
 * it showed then.
 */
function adoptOldInbox(now = Date.now()): void {
  const shown = [...savedShows.value.keys()]
    .filter((id) => subscriptions.ids.value.has(id))
    .flatMap((id) => catalog.value.get(id) ?? [])
    .filter((e) =>
      e.publishedAt.getTime() >= now - INBOX_DAYS * DAY_MS || isStarted(e)
    );
  if (!shown.length) return;
  inboxIds.add(shown.map((e) => e.id));
  noteJustOut(shown, now);
}

/**
 * For episodes in the Inbox from before it was noted when each was put in:
 * those out in the last 24 hours are taken to have been put in as they came
 * out (so they are new for what is left of their day). Not those played or
 * archived.
 */
function noteJustOut(list: Episode[], now = Date.now()): void {
  const just = list.filter((e) =>
    e.publishedAt.getTime() > now - DAY_MS && e.progress === 0 &&
    !archived.ids.value.has(e.id)
  );
  changeAddedAt((next) =>
    just.forEach((e) => next.set(e.id, e.publishedAt.getTime()))
  );
}

/**
 * For an Inbox from when "new" was a mark that stayed until an episode was
 * played or archived: of the episodes so marked, those just out are noted
 * as put in then; the mark itself is forgotten.
 */
async function adoptOldNew(): Promise<void> {
  const marked = new Set(await store.get<string[]>("new") ?? []);
  noteJustOut(inboxAll.value.filter((e) => marked.has(e.id)));
  void store.del("new");
}

/** Restores persisted state from IndexedDB. */
export async function loadState(): Promise<void> {
  const [hadInbox, hadAdded] = await Promise.all([
    inboxIds.load(),
    store.get<Record<string, number>>(ADDED_KEY).then((saved) => {
      if (saved) addedAt.value = new Map(Object.entries(saved));
      return !!saved;
    }),
    downloads.load(),
    favorites.load(),
    queue.load(),
    archived.load(),
    subscriptions.load(),
    notify.load(),
    store.get<Show[]>(SHOWS_KEY).then((shows) => {
      if (shows) savedShows.value = new Map(shows.map((s) => [s.id, s]));
    }),
  ]);
  savedProgress = await store.get<Record<string, number>>(PROGRESS_KEY) ?? {};
  episodes.value = episodes.value.map(withProgress);
  // Subscribed shows' episode lists, saved at the last refresh.
  const feeds = await Promise.all(
    [...savedShows.value.keys()].map(async (id) =>
      [id, await store.get<Episode[]>(feedKey(id))] as const
    ),
  );
  const next = new Map(catalog.value);
  for (const [id, list] of feeds) if (list) next.set(id, list);
  catalog.value = new Map(
    [...next].map(([id, list]) => [id, list.map(withProgress)]),
  );
  if (!hadInbox) adoptOldInbox();
  if (!hadAdded) await adoptOldNew();
  // Subscriptions made before a show's bell did anything have it off, not
  // by choice: once, they are all turned on, as a new subscription's is.
  if (!await store.get<boolean>(BELLS_KEY)) {
    notify.add([...subscriptions.ids.value]);
    void store.set(BELLS_KEY, true);
  }
  watchSaved((ids) => (savedAudio.value = ids));
  void dropUnfinished().catch(() => {});
  // Subscribed shows' covers: read from the device, or fetched if missing.
  await loadArtwork([...savedShows.value.values()]);
}
