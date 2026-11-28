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
