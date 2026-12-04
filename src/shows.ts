/** Show (podcast) model and pure helpers. */
import type { NoteBlock } from "./episodes.ts";

export interface Show {
  id: string;
  name: string;
  category: string;
  /** How often new episodes come out ("Weekly"). */
  cadence?: string;
  /** One-line pitch, for lists. */
  blurb?: string;
  /** Full description, for the show page (falls back to `blurb`). */
  description?: string;
  /**
   * The description with its formatting (paragraphs, lists, links), from the
   * show's feed. The show page prefers it to `description`.
   */
  descriptionNotes?: NoteBlock[];
  /** Host or publisher. */
  author?: string;
  /** RSS feed, for shows found in the podcast directory. */
  feedUrl?: string;
  /** Cover image, full size (600px); `art` is shown while it loads or if it fails. */
  artworkUrl?: string;
  /** The cover at thumbnail size (100px), for lists. */
  artworkUrlSmall?: string;
  /**
   * Copies of the cover kept on the device (subscribed shows), as URLs that
   * work offline. Filled in when a show is read (see artwork_cache.ts);
   * never saved.
   */
  artworkLocal?: { small?: string; large?: string };
  /** Placeholder artwork: monogram on a solid color. */
  art: { bg: string; fg: string; mono: string };
}

export const CATEGORIES = [
  "All",
  "Comedy",
  "Science",
  "True crime",
  "News",
  "Business",
];

/**
 * The 100px version of an Apple podcast cover URL (".../600x600bb.jpg"), for
 * shows saved before `artworkUrlSmall` existed.
 */
function thumbnailOf(url: string | undefined): string | undefined {
  const small = url?.replace(/\/\d+x\d+bb(\.\w+)$/, "/100x100bb$1");
  return small === url ? undefined : small;
}

/** The remote URL of a show's cover at `size`, if it has one. */
export function artworkUrlFor(
  show: Show,
  size: "small" | "large",
): string | undefined {
  if (size === "large") return show.artworkUrl ?? show.artworkUrlSmall;
  return show.artworkUrlSmall ?? thumbnailOf(show.artworkUrl) ??
    show.artworkUrl;
}

/**
 * The cover to draw at `size`: the copy on the device if there is one, else
 * the remote one. Lists use "small"; anything bigger than a row's thumbnail
 * uses "large".
 */
export function artworkFor(
  show: Show,
  size: "small" | "large",
): string | undefined {
  return show.artworkLocal?.[size] ?? artworkUrlFor(show, size);
}

/** Case-insensitive match on name or category; empty query matches all. */
export function matchesQuery(s: Show, query: string): boolean {
  const q = query.trim().toLowerCase();
  return !q || s.name.toLowerCase().includes(q) ||
    s.category.toLowerCase().includes(q);
}

export const inCategory = (s: Show, category: string) =>
  category === "All" || s.category === category;

/** The orders "Your shows" can be listed in. */
export type ShowSort = "updated" | "az" | "za";

/** Each order, with what to call it, in the order they are stepped through. */
export const SHOW_SORTS: readonly { id: ShowSort; label: string }[] = [
  { id: "updated", label: "Recently updated" },
  { id: "az", label: "A–Z" },
  { id: "za", label: "Z–A" },
];

/** The order after `sort`, going round. */
export function nextShowSort(sort: ShowSort): ShowSort {
  const at = SHOW_SORTS.findIndex((s) => s.id === sort);
  return SHOW_SORTS[(at + 1) % SHOW_SORTS.length].id;
}

const byName = new Intl.Collator(undefined, {
  sensitivity: "base",
  numeric: true,
});
/** A show's name as it's filed: without a leading "The", "A" or "An". */
const filedAs = (s: Show) => s.name.trim().replace(/^(the|an?)\s+/i, "");

/**
 * `shows` in the order `sort`: by name, or the show with the newest episode
 * first. `updatedAt` says when a show's newest episode came out (ms); shows
 * that tie, or have no episodes known, keep the order they came in.
 */
export function sortShows(
  shows: readonly Show[],
  sort: ShowSort,
  updatedAt: (show: Show) => number,
): Show[] {
  const sorted = [...shows];
  if (sort === "updated") {
    return sorted.sort((a, b) => updatedAt(b) - updatedAt(a));
  }
  sorted.sort((a, b) => byName.compare(filedAs(a), filedAs(b)));
  return sort === "za" ? sorted.reverse() : sorted;
}
