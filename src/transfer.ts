/**
 * Taking subscriptions out of the app and bringing them in, as an OPML file
 * (opml.ts): the way to move between podcast apps.
 */
import { Capacitor } from "@capacitor/core";
import { Directory, Encoding, Filesystem } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";
import { computed, signal } from "@preact/signals";
import { placeholderArt, searchPodcasts } from "./directory.ts";
import { loadFeed } from "./feed.ts";
import { showNotice, toggleSubscription } from "./library.ts";
import { pushView } from "./nav.ts";
import { type OpmlFeed, parseOpml, toOpml } from "./opml.ts";
import type { Show } from "./shows.ts";
import { pluralize } from "./episodes.ts";
import { savedShows, subscriptions } from "./state.ts";

const FILE_NAME = "bottlenose-subscriptions.opml";

/** Whether the "Import & export" screen is open (over More). */
export const transferOpen = signal(false);

export function openTransfer(): void {
  if (transferOpen.value) return;
  transferOpen.value = true;
  pushView(() => (transferOpen.value = false));
}

/** An import under way: how many of the file's shows have been dealt with. */
export const importing = signal<{ done: number; total: number } | undefined>(
  undefined,
);
/** How the last import or export went, to show on the screen. */
export const transferResult = signal<string | undefined>(undefined);

/** The subscribed shows that have a feed, which is what a file can carry. */
const subscribed = computed((): Show[] =>
  [...savedShows.value.values()].filter((s) =>
    s.feedUrl && subscriptions.ids.value.has(s.id)
  )
);
export const exportCount = computed(() => subscribed.value.length);

/**
 * One address for a feed however it's written: without the scheme, "www."
 * or a closing slash, and in lower case.
 */
function sameFeed(url: string): string {
  return url.trim().toLowerCase().replace(/^https?:\/\//, "")
    .replace(/^www\./, "").replace(/\/+$/, "");
}

/**
 * Writes the subscriptions to an OPML file. The Android app hands it to the
 * share sheet (to save, send, or open in another app); a browser downloads
 * it.
 */
export async function exportSubscriptions(): Promise<void> {
  const shows = subscribed.value;
  if (shows.length === 0) return;
  const xml = toOpml(
    shows.map((s) => ({ name: s.name, feedUrl: s.feedUrl! })),
  );
  try {
    if (Capacitor.isNativePlatform()) {
      const { uri } = await Filesystem.writeFile({
        path: FILE_NAME,
        data: xml,
        directory: Directory.Cache,
        encoding: Encoding.UTF8,
      });
      await Share.share({
        title: "Bottlenose subscriptions",
        files: [uri],
        dialogTitle: "Export subscriptions",
      });
    } else {
      const url = URL.createObjectURL(
        new Blob([xml], { type: "text/x-opml" }),
      );
      const link = document.createElement("a");
      link.href = url;
      link.download = FILE_NAME;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    }
    transferResult.value = `Exported ${pluralize(shows.length, "show")}.`;
  } catch (err) {
    // Closing the share sheet without choosing anything isn't a failure.
    if (/cancel|abort/i.test(String((err as Error)?.message ?? err))) return;
    console.warn("Export failed", err);
    transferResult.value = "Couldn’t export your subscriptions.";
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

/** Subscribes to the shows in an OPML file that aren't subscribed already. */
export async function importSubscriptions(file: Blob): Promise<void> {
  if (importing.value) return;
  transferResult.value = undefined;
  let feeds: OpmlFeed[];
  try {
    feeds = parseOpml(await file.text());
  } catch {
    transferResult.value = "That isn’t an OPML file.";
    return;
  }
  if (feeds.length === 0) {
    transferResult.value = "No podcasts found in that file.";
    return;
  }
  const have = new Set(subscribed.value.map((s) => sameFeed(s.feedUrl!)));
  directoryDown = false;
  let added = 0;
  let failed = 0;
  importing.value = { done: 0, total: feeds.length };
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
    importing.value = { done: i + 1, total: feeds.length };
  }
  importing.value = undefined;
  const already = feeds.length - added;
  transferResult.value = [
    added ? `Added ${pluralize(added, "show")}.` : "Nothing new to add.",
    already
      ? `${already} ${already === 1 ? "was" : "were"} already in your shows.`
      : "",
    failed
      ? `${failed} couldn’t be reached, and ${
        failed === 1 ? "has" : "have"
      } no episodes yet.`
      : "",
  ].filter(Boolean).join(" ");
  // Said on the screen itself, if that's still open.
  if (!transferOpen.value) showNotice(transferResult.value);
}
