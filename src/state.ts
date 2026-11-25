/**
 * App-wide state as Preact signals. Components that read `.value` re-render
 * automatically when it changes. Playback state lives in player.ts.
 */
import { computed, type Signal, signal } from "@preact/signals";
import {
  type Episode,
  type Filter,
  SAMPLE_CATALOG,
  SAMPLE_DOWNLOADED,
  SAMPLE_EPISODES,
} from "./episodes.ts";
import { getShow, SAMPLE_SUBSCRIPTIONS, type Show } from "./shows.ts";
import * as store from "./store.ts";

export type Tab = "home" | "queue" | "inbox" | "shows" | "more";

export const tab = signal<Tab>("inbox");

/** Shows tab: search text, Explore category, and whether "See all" is open. */
export const showsQuery = signal("");
export const exploreCategory = signal("All");
export const featuredOpen = signal(false);

/** The show whose page is open (see openShow in show_detail.tsx). */
export const detailShow = signal<Show | undefined>(undefined);

/** Inbox episodes: new episodes from subscribed shows. */
export const episodes = signal<Episode[]>(SAMPLE_EPISODES);
export const filter = signal<Filter>("all");

/**
 * Other known episodes by show id: sample back catalogs and episodes loaded
 * from feeds. Show pages list these along with the show's Inbox episodes.
 */
export const catalog = signal<ReadonlyMap<string, Episode[]>>(
  Map.groupBy(SAMPLE_CATALOG, (e) => e.showId),
);

/** Inbox badge: episodes not yet started. */
export const newCount = computed(() =>
  episodes.value.filter((e) => e.progress === 0).length
);

/**
 * A set of ids saved to IndexedDB under `key`. Iteration order is most
 * recently added first.
 */
function persistedSet(key: string, initial: string[] = []) {
  const ids: Signal<ReadonlySet<string>> = signal(new Set(initial));
  return {
    ids,
    toggle(id: string): void {
      const next = ids.value.has(id)
        ? new Set([...ids.value].filter((x) => x !== id))
        : new Set([id, ...ids.value]);
      ids.value = next;
      void store.set(key, [...next]);
    },
    async load(): Promise<void> {
      const saved = await store.get<string[]>(key);
      if (saved) ids.value = new Set(saved);
    },
  };
}

export const downloads = persistedSet("downloaded", SAMPLE_DOWNLOADED);
export const favorites = persistedSet("favorites");
export const subscriptions = persistedSet(
  "subscriptions",
  SAMPLE_SUBSCRIPTIONS,
);
/** Shows the user wants new-episode notifications for. */
export const notify = persistedSet("notify");

/**
 * Shows the user added from the podcast directory, by id. The built-in sample
 * shows aren't stored here; `findShow` checks both.
 */
const SHOWS_KEY = "shows";
export const savedShows = signal<ReadonlyMap<string, Show>>(new Map());

/** Directory shows seen this session (e.g. a search result's page). */
const seenShows = new Map<string, Show>();

/** Makes `show` findable by id for this session. */
export function rememberShow(show: Show): void {
  if (!getShow(show.id)) seenShows.set(show.id, show);
}

export function findShow(id: string): Show | undefined {
  return savedShows.value.get(id) ?? seenShows.get(id) ?? getShow(id);
}

/** The show an episode belongs to. */
export function showOf(e: Episode): Show {
  const show = findShow(e.showId);
  if (!show) throw new Error(`Unknown show ${e.showId} for episode ${e.id}`);
  return show;
}

/**
 * Subscribes to or unsubscribes from `show`. Directory shows are saved (or
 * forgotten) along with the subscription so "Your shows" can list them.
 */
export function toggleSubscription(show: Show): void {
  const adding = !subscriptions.ids.value.has(show.id);
  if (!getShow(show.id)) {
    const next = new Map(savedShows.value);
    if (adding) next.set(show.id, show);
    else next.delete(show.id);
    savedShows.value = next;
    void store.set(SHOWS_KEY, [...next.values()]);
  }
  subscriptions.toggle(show.id);
}

/** Unplayed episodes per show id, for the "Your shows" badges. */
export const newByShow = computed(() => {
  const counts = new Map<string, number>();
  for (const e of episodes.value) {
    if (e.progress === 0) counts.set(e.showId, (counts.get(e.showId) ?? 0) + 1);
  }
  return counts;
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

/** Adds a show's episodes (e.g. from its feed), with any saved progress. */
export function setCatalog(showId: string, list: Episode[]): void {
  const next = new Map(catalog.value);
  next.set(showId, list.map(withProgress));
  catalog.value = next;
}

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

export function findEpisode(id: string | undefined): Episode | undefined {
  if (!id) return undefined;
  return episodes.value.find((e) => e.id === id) ??
    [...catalog.value.values()].flat().find((e) => e.id === id);
}

/** Restores persisted state from IndexedDB. */
export async function loadState(): Promise<void> {
  await Promise.all([
    downloads.load(),
    favorites.load(),
    subscriptions.load(),
    notify.load(),
    store.get<Show[]>(SHOWS_KEY).then((shows) => {
      if (shows) savedShows.value = new Map(shows.map((s) => [s.id, s]));
    }),
  ]);
  savedProgress = await store.get<Record<string, number>>(PROGRESS_KEY) ?? {};
  episodes.value = episodes.value.map(withProgress);
  catalog.value = new Map(
    [...catalog.value].map(([id, list]) => [id, list.map(withProgress)]),
  );
}
