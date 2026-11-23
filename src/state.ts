/**
 * App-wide state as Preact signals. Components that read `.value` re-render
 * automatically when it changes. Playback state lives in player.ts.
 */
import { computed, type Signal, signal } from "@preact/signals";
import {
  type Episode,
  type Filter,
  SAMPLE_DOWNLOADED,
  SAMPLE_EPISODES,
} from "./episodes.ts";
import * as store from "./store.ts";

export type Tab = "home" | "queue" | "inbox" | "shows" | "more";

export const tab = signal<Tab>("inbox");
export const episodes = signal<Episode[]>(SAMPLE_EPISODES);
export const filter = signal<Filter>("all");

/** Inbox badge: episodes not yet started. */
export const newCount = computed(() =>
  episodes.value.filter((e) => e.progress === 0).length
);

/** A set of episode ids saved to IndexedDB under `key`. */
function persistedSet(key: string, initial: string[] = []) {
  const ids: Signal<ReadonlySet<string>> = signal(new Set(initial));
  return {
    ids,
    toggle(id: string): void {
      const next = new Set(ids.value);
      if (!next.delete(id)) next.add(id);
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

const PROGRESS_KEY = "progress";

/** Updates one episode's played fraction (0..1). */
export function setProgress(id: string, progress: number): void {
  episodes.value = episodes.value.map((e) =>
    e.id === id ? { ...e, progress } : e
  );
}

/** Saves every episode's played fraction to IndexedDB. */
export function saveProgress(): Promise<void> {
  const map: Record<string, number> = {};
  for (const e of episodes.value) map[e.id] = e.progress;
  return store.set(PROGRESS_KEY, map);
}

export function findEpisode(id: string | undefined): Episode | undefined {
  return episodes.value.find((e) => e.id === id);
}

/** Restores persisted state from IndexedDB. */
export async function loadState(): Promise<void> {
  await Promise.all([downloads.load(), favorites.load()]);
  const progress = await store.get<Record<string, number>>(PROGRESS_KEY);
  if (progress) {
    episodes.value = episodes.value.map((e) => ({
      ...e,
      progress: progress[e.id] ?? e.progress,
    }));
  }
}
