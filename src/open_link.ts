/**
 * Opens the episode a link points to (see share_link.ts): the link the app
 * was opened with, and, in the Android app, any tapped while it's running.
 *
 * The episode's show is found (among the user's own, else in the directory)
 * and its feed read, and the episode's page opens over whatever was open.
 * Nothing is subscribed to. If the episode has gone from the feed, its
 * show's page opens instead.
 */
import { App } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import { lookupPodcast, placeholderArt } from "./directory.ts";
import { openEpisode } from "./episode_detail.tsx";
import { loadShowFeed, showNotice } from "./library.ts";
import { backToRootThen } from "./nav.ts";
import { UnreadableOnWeb } from "./net.ts";
import { type EpisodeLink, parseEpisodeLink } from "./share_link.ts";
import { openShow } from "./show_detail.tsx";
import type { Show } from "./shows.ts";
import { findEpisode, findShow, rememberShow } from "./state.ts";

/** The show a link names: the user's own copy of it, where they have one. */
async function showOf(link: EpisodeLink): Promise<Show | undefined> {
  if ("itunesId" in link.show) {
    const { itunesId } = link.show;
    return findShow(`itunes:${itunesId}`) ?? await lookupPodcast(itunesId);
  }
  const { feedUrl } = link.show;
  const name = link.show.name?.trim() || new URL(feedUrl).hostname;
  // As a show imported by its feed is made (transfer.ts).
  return findShow(`feed:${feedUrl}`) ?? {
    id: `feed:${feedUrl}`,
    name,
    category: "Podcast",
    feedUrl,
    art: placeholderArt(name),
  };
}

async function open(link: EpisodeLink): Promise<void> {
  let show: Show | undefined;
  try {
    show = await showOf(link);
    if (!show) return showNotice("Couldn’t find that episode’s show.");
    rememberShow(show);
    await loadShowFeed(show);
  } catch (err) {
    console.warn("Couldn't open the linked episode", link, err);
    // The show itself, if that much was found: its page can try again.
    if (show) {
      const found = show;
      backToRootThen(() => openShow(found));
    }
    return showNotice(
      err instanceof UnreadableOnWeb
        ? "The web version of Bottlenose doesn’t support this show."
        : "Couldn’t open that episode. Check your connection.",
    );
  }
  const found = show;
  const episode = findEpisode(`${show.id}|${link.guid}`);
  backToRootThen(() => {
    if (episode) return openEpisode(episode);
    openShow(found);
    showNotice("That episode is no longer in the show’s feed.");
  });
}

/**
 * Starts opening linked episodes, once the app's saved data is in (`loaded`):
 * the user's own shows are looked among first.
 */
export function startLinks(loaded: Promise<unknown>): void {
  const handle = (url: string | undefined) => {
    const link = url && parseEpisodeLink(url);
    if (link) void loaded.catch(() => {}).then(() => open(link));
    return !!link;
  };
  // The web app is handed the link in its own address: taken out once read,
  // so that it isn't opened again by a reload.
  if (handle(location.href)) {
    history.replaceState(history.state, "", location.pathname);
  }
  if (!Capacitor.isNativePlatform()) return;
  // The Android app: the link it was opened with, and those tapped later.
  void App.getLaunchUrl().then((launch) => handle(launch?.url)).catch(() => {});
  void App.addListener("appUrlOpen", ({ url }) => void handle(url));
}
