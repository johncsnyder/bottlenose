/**
 * Podcast directory search via the Apple iTunes Search API
 * (https://performance-partners.apple.com/search-api). It's free, needs no
 * key, and sends `Access-Control-Allow-Origin: *`, so the app can call it
 * straight from the browser. Apple asks clients to stay around 20 requests a
 * minute, so callers should debounce and we cache results per query.
 */
import type { Show } from "./shows.ts";

const ENDPOINT = "https://itunes.apple.com/search";

/** The fields we use from an iTunes `kind: "podcast"` result. */
export interface ItunesPodcast {
  collectionId: number;
  collectionName: string;
  artistName?: string;
  feedUrl?: string;
  artworkUrl600?: string;
  artworkUrl100?: string;
  primaryGenreName?: string;
  trackCount?: number;
}

/** Converts one iTunes result to a Show, or undefined if it has no feed. */
export function fromItunes(r: ItunesPodcast): Show | undefined {
  if (!r.feedUrl || !r.collectionName) return undefined;
  return {
    id: `itunes:${r.collectionId}`,
    name: r.collectionName,
    category: r.primaryGenreName ?? "Podcast",
    author: r.artistName,
    feedUrl: r.feedUrl,
    artworkUrl: r.artworkUrl600 ?? r.artworkUrl100,
    artworkUrlSmall: r.artworkUrl100,
    art: placeholderArt(r.collectionName),
  };
}

/** Monogram and colors shown until (or if) the real artwork loads. */
export function placeholderArt(name: string): Show["art"] {
  const words = name.replace(/^the\s+/i, "").match(/[\p{L}\p{N}]+/gu) ?? [];
  const mono = words.slice(0, 2).map((w) => w[0]).join("").toUpperCase() ||
    "?";
  let hash = 0;
  for (const ch of name) hash = (hash * 31 + ch.codePointAt(0)!) | 0;
  const hue = Math.abs(hash) % 360;
  return {
    bg: `hsl(${hue} 45% 28%)`,
    fg: `hsl(${hue} 90% 88%)`,
    mono,
  };
}

const cache = new Map<string, Show[]>();

/** Searches podcasts by title, author or topic. */
export async function searchPodcasts(
  term: string,
  opts: { signal?: AbortSignal; limit?: number } = {},
): Promise<Show[]> {
  const q = term.trim().toLowerCase();
  if (!q) return [];
  const hit = cache.get(q);
  if (hit) return hit;

  const url = new URL(ENDPOINT);
  url.search = new URLSearchParams({
    media: "podcast",
    entity: "podcast",
    term: q,
    limit: String(opts.limit ?? 30),
  }).toString();
  const res = await fetch(url, { signal: opts.signal });
  if (!res.ok) throw new Error(`Podcast search failed (${res.status})`);
  const body = await res.json() as { results?: ItunesPodcast[] };
  const shows = (body.results ?? [])
    .map(fromItunes)
    .filter((s): s is Show => !!s);
  cache.set(q, shows);
  return shows;
}

/**
 * The show the directory has under `itunesId` (the number in a directory
 * show's id, "itunes:1200361736"); nothing if it has none, or none with a
 * feed.
 */
export async function lookupPodcast(
  itunesId: string,
): Promise<Show | undefined> {
  const url = new URL("https://itunes.apple.com/lookup");
  url.search = new URLSearchParams({ entity: "podcast", id: itunesId })
    .toString();
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Podcast lookup failed (${res.status})`);
  const body = await res.json() as { results?: ItunesPodcast[] };
  return (body.results ?? []).map(fromItunes).find((s) => !!s);
}
