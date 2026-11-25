/**
 * Loads a show's RSS feed for its description and episodes. In a browser,
 * most podcast hosts (Simplecast, Megaphone, Art19, Libsyn, Buzzsprout,
 * Transistor…) send `Access-Control-Allow-Origin: *`; feeds from hosts that
 * don't (e.g. Anchor) fail there, but load in the Android app (see net.ts).
 */
import type { Episode } from "./episodes.ts";
import { fetchText } from "./net.ts";

export interface Feed {
  description?: string;
  author?: string;
  episodes: Episode[];
}

const cache = new Map<string, Promise<Feed>>();

/** Episode summaries are cut to this length (lists show two lines). */
const BLURB_CHARS = 300;

/**
 * Fetches and parses a feed. Repeat calls share one request per session,
 * unless `fresh` asks for the latest.
 */
export function loadFeed(
  feedUrl: string,
  showId: string,
  { fresh = false } = {},
): Promise<Feed> {
  let p = fresh ? undefined : cache.get(feedUrl);
  if (!p) {
    p = fetchText(feedUrl).then((xml) => parseFeed(xml, showId));
    // Let a later visit retry after a failure.
    p.catch(() => cache.delete(feedUrl));
    cache.set(feedUrl, p);
  }
  return p;
}

/** Parses RSS 2.0 (with iTunes tags) into a Feed. Browser only (DOMParser). */
export function parseFeed(xml: string, showId: string): Feed {
  const doc = new DOMParser().parseFromString(xml, "text/xml");
  const channel = doc.querySelector("channel");
  if (!channel) throw new Error("Not an RSS feed");
  const text = (el: Element, tag: string) =>
    childText(el, tag)?.trim() || undefined;

  const episodes: Episode[] = [];
  for (const item of [...channel.getElementsByTagName("item")]) {
    const title = text(item, "title");
    const enclosure = item.getElementsByTagName("enclosure")[0];
    const audioUrl = enclosure?.getAttribute("url") ?? undefined;
    if (!title || !audioUrl) continue;
    const guid = text(item, "guid") ?? audioUrl;
    const pub = new Date(text(item, "pubDate") ?? "");
    const bytes = Number(enclosure.getAttribute("length")) || 0;
    const summary = text(item, "itunes:summary") ?? text(item, "description") ??
      text(item, "content:encoded");
    episodes.push({
      id: `${showId}|${guid}`,
      showId,
      title,
      blurb: summary && htmlToText(summary).slice(0, BLURB_CHARS),
      minutes: Math.max(
        1,
        Math.round(parseDuration(text(item, "itunes:duration")) / 60),
      ),
      sizeMB: Math.round(bytes / 1e6),
      publishedAt: isNaN(pub.getTime()) ? new Date(0) : pub,
      progress: 0,
      audioUrl,
    });
  }

  const description = text(channel, "description") ??
    text(channel, "itunes:summary");
  return {
    description: description && htmlToText(description),
    author: text(channel, "itunes:author"),
    episodes,
  };
}

/** Text of `el`'s first direct child named `tag` (not nested items'). */
function childText(el: Element, tag: string): string | undefined {
  for (const child of el.children) {
    if (child.tagName === tag) return child.textContent ?? undefined;
  }
  return undefined;
}

/** Plain text from an HTML fragment (show notes often contain markup). */
function htmlToText(html: string): string {
  const doc = new DOMParser().parseFromString(html, "text/html");
  return (doc.body.textContent ?? "").replace(/\s+/g, " ").trim();
}

/** `itunes:duration` in seconds: "3600", "62:05", "1:02:05". 0 if unknown. */
export function parseDuration(value: string | undefined): number {
  if (!value) return 0;
  const parts = value.trim().split(":").map(Number);
  if (parts.some(isNaN)) return 0;
  return parts.reduce((total, n) => total * 60 + n, 0);
}
