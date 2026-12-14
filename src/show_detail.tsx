import { askToNotify } from "./episode_notices.ts";
import { useEffect, useState } from "preact/hooks";
import { openEpisode } from "./episode_detail.tsx";
import { isPlayed, notesFromText } from "./episodes.ts";
import type { Feed } from "./feed.ts";
import { withLocalArtwork } from "./artwork_cache.ts";
import { loadShowFeed, toggleDownload, toggleSubscription } from "./library.ts";
import { back, pushView } from "./nav.ts";
import { UnreadableOnWeb } from "./net.ts";
import { markAllPlayed } from "./played.ts";
import {
  addToQueue,
  nowPlaying,
  play,
  playing,
  togglePlay,
  togglePlayed,
  toggleQueued,
} from "./player.ts";
import { shareEpisode, shareShow } from "./share.ts";
import type { Show } from "./shows.ts";
import {
  addToInbox,
  detailShow,
  downloading,
  episodesOfShow,
  favorites,
  inboxIds,
  newIds,
  notify,
  pendingDownloads,
  queue,
  rememberShow,
  removeFromInbox,
  savedIds,
  subscriptions,
} from "./state.ts";
import { ShowScreen } from "./ui/show_screen.tsx";

/** Episodes listed at first; "Show more" adds this many more. */
const PAGE = 50;

/** Opens a show's page; the back button returns to where it was opened. */
export function openShow(show: Show): void {
  rememberShow(show);
  detailShow.value = show;
  pushView(() => (detailShow.value = undefined));
}

type FeedState =
  | { status: "none" | "loading" | "error" | "unsupported" }
  | { status: "done"; feed: Feed };

/** Loads the show's feed (directory shows only) into the episode catalog. */
function useFeed(show: Show): [FeedState, () => void] {
  const [state, setState] = useState<FeedState>({ status: "none" });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!show.feedUrl) return;
    let live = true;
    setState({ status: "loading" });
    loadShowFeed(show).then(
      (feed) => {
        if (live) setState({ status: "done", feed });
      },
      (err) => {
        console.warn("Feed failed to load", show.feedUrl, err);
        if (live) {
          setState({
            status: err instanceof UnreadableOnWeb ? "unsupported" : "error",
          });
        }
      },
    );
    return () => {
      live = false;
    };
  }, [show.id, attempt]);
  return [state, () => setAttempt((n) => n + 1)];
}

/** A show's page: loads its feed and lists its episodes. */
export function ShowDetail({ show }: { show: Show }) {
  const [feedState, retry] = useFeed(show);
  const [newestFirst, setNewestFirst] = useState(true);
  const [shown, setShown] = useState(PAGE);
  const [descriptionOpen, setDescriptionOpen] = useState(false);
  const feed = feedState.status === "done" ? feedState.feed : undefined;

  const all = episodesOfShow(show.id).sort((a, b) =>
    (b.publishedAt.getTime() - a.publishedAt.getTime()) *
    (newestFirst ? 1 : -1)
  );
  const currentId = nowPlaying.value?.id;
  // The episode whose menu is open. Android's back button closes the menu.
  const [menuId, setMenuId] = useState<string>();
  // The show's own menu, which the back button also closes.
  const [showMenu, setShowMenu] = useState(false);

  return (
    <ShowScreen
      show={withLocalArtwork(show)}
      author={show.author ?? feed?.author}
      // With the feed's formatting where there is any; else as plain text.
      description={feed?.descriptionNotes ?? show.descriptionNotes ??
        notesFromText(
          show.description ?? feed?.description ?? show.blurb ?? "",
        )}
      descriptionOpen={descriptionOpen}
      subscribed={subscriptions.ids.value.has(show.id)}
      notifying={notify.ids.value.has(show.id)}
      episodes={all.slice(0, shown)}
      total={all.length}
      newestFirst={newestFirst}
      feed={feedState.status}
      currentId={currentId}
      playing={playing.value}
      newIds={newIds.value}
      // The Inbox only lists subscribed shows' episodes.
      inboxIds={subscriptions.ids.value.has(show.id)
        ? inboxIds.ids.value
        : undefined}
      savedIds={savedIds.value}
      // Ones waiting their turn count as downloading here.
      downloadingIds={{
        has: (id) =>
          downloading.value.has(id) || pendingDownloads.value.has(id),
      }}
      onBack={back}
      onToggleSubscribe={() => toggleSubscription(show)}
      onToggleNotify={() => {
        notify.toggle(show.id);
        if (notify.ids.value.has(show.id)) askToNotify();
      }}
      onToggleDescription={() => setDescriptionOpen(!descriptionOpen)}
      onToggleSort={() => setNewestFirst(!newestFirst)}
      onShowMore={() => setShown(shown + PAGE)}
      onRetry={retry}
      onOpenEpisode={openEpisode}
      onPlay={(e) => (e.id === currentId ? togglePlay() : play(e))}
      onToggleDownload={(e) => void toggleDownload(e)}
      onToggleInbox={(e) =>
        inboxIds.ids.value.has(e.id) ? removeFromInbox([e]) : addToInbox([e])}
      queuedIds={queue.ids.value}
      favoriteIds={favorites.ids.value}
      downloading={downloading.value}
      menu={all.find((e) => e.id === menuId)}
      onOpenMenu={(e) => {
        setMenuId(e.id);
        pushView(() => setMenuId(undefined));
      }}
      onCloseMenu={() => back()}
      showMenu={showMenu}
      onShareShow={() => void shareShow(show)}
      // All of them, not only those listed so far. Said in a notice that
      // offers to undo it.
      unplayedCount={all.filter((e) => !isPlayed(e)).length}
      onMarkAllPlayed={() => markAllPlayed(all)}
      onOpenShowMenu={() => {
        setShowMenu(true);
        pushView(() => setShowMenu(false));
      }}
      onCloseShowMenu={() => back()}
      onShare={(e) => void shareEpisode(e, show)}
      onToggleQueue={toggleQueued}
      onQueue={addToQueue}
      onTogglePlayed={togglePlayed}
      onToggleFavorite={(e) => favorites.toggle(e.id)}
    />
  );
}
