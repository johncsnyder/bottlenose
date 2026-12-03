/**
 * Links to an episode that open it in Bottlenose: in the Android app where
 * it's installed (an Android App Link, see AndroidManifest.xml), and
 * otherwise in the web version.
 *
 * There is no server to look an episode up on, so a link says where to find
 * it: its show (the directory's id for it, or its feed and name where the
 * directory has none) and the episode's id in that show's feed.
 *
 *   https://johncsnyder.github.io/bottlenose/episode/?s=1200361736&e=<guid>
 *   https://johncsnyder.github.io/bottlenose/episode/?f=<feed>&n=<name>&e=<guid>
 *
 * The page at that address (public/episode/index.html) hands the link to the
 * web app as `…/bottlenose/#episode?…`, which `parseEpisodeLink` reads too.
 */
import type { Episode } from "./episodes.ts";
import type { Show } from "./shows.ts";

/** Where episode links point. The Android app opens links under it. */
export const LINK_BASE = "https://johncsnyder.github.io/bottlenose/episode/";

/** Marks the link in the web app's own address, after the "#". */
const HASH = "#episode?";

/** What an episode link says. */
export interface EpisodeLink {
  /** The show: the directory's (iTunes) id for it, or else its feed. */
  show: { itunesId: string } | { feedUrl: string; name?: string };
  /** The episode's id in the show's feed. */
  guid: string;
}

const ITUNES = "itunes:";

/**
 * The link to an episode, or nothing for one that can't be found again from
 * a link (a made-up sample, which has no feed).
 */
export function episodeLink(e: Episode, show: Show): string | undefined {
  // An episode's id is its show's, then "|", then its id in the feed.
  if (!show.feedUrl || !e.id.startsWith(`${show.id}|`)) return undefined;
  const guid = e.id.slice(show.id.length + 1);
  const params: Record<string, string> = show.id.startsWith(ITUNES)
    ? { s: show.id.slice(ITUNES.length), e: guid }
    : { f: show.feedUrl, n: show.name, e: guid };
  return `${LINK_BASE}?${new URLSearchParams(params)}`;
}

/** Reads an episode link, in either form; nothing if `url` isn't one. */
export function parseEpisodeLink(url: string): EpisodeLink | undefined {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return undefined;
  }
  const base = new URL(LINK_BASE);
  const params = parsed.hash.startsWith(HASH)
    ? new URLSearchParams(parsed.hash.slice(HASH.length))
    : parsed.host === base.host &&
        parsed.pathname.replace(/\/?$/, "/") === base.pathname
    ? parsed.searchParams
    : undefined;
  const guid = params?.get("e");
  if (!params || !guid) return undefined;
  const itunesId = params.get("s");
  if (itunesId && /^\d+$/.test(itunesId)) return { show: { itunesId }, guid };
  const feedUrl = params.get("f");
  if (!feedUrl || !/^https?:\/\//i.test(feedUrl)) return undefined;
  return { show: { feedUrl, name: params.get("n") ?? undefined }, guid };
}

/**
 * What sharing an episode sends: its show and title, then its own web page
 * and the link that opens it in Bottlenose, each where it has one, with a
 * blank line between them.
 */
export function episodeShareText(e: Episode, show: Show): string {
  const link = episodeLink(e, show);
  const lines = [
    e.link && `Episode webpage: ${e.link}`,
    link && `Listen in Bottlenose: ${link}`,
    // Something to follow, if nothing else: the audio itself.
    !link && !e.link && e.audioUrl && `Media file: ${e.audioUrl}`,
  ].filter(Boolean);
  const heading = `${show.name}: ${e.title}`;
  return [heading, ...lines].join("\n\n");
}
