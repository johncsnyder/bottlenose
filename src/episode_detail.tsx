import { useState } from "preact/hooks";
import { toggleDownload } from "./library.ts";
import { back, backThen, pushView } from "./nav.ts";
import {
  addToQueue,
  nowPlaying,
  play,
  playing,
  togglePlay,
  togglePlayed,
  toggleQueued,
} from "./player.ts";
import { shareEpisode } from "./share.ts";
import { openShow } from "./show_detail.tsx";
import type { Episode } from "./episodes.ts";
import {
  addToInbox,
  detailEpisodeId,
  detailShow,
  downloading,
  favorites,
  findEpisode,
  inboxIds,
  isSampleShow,
  newIds,
  pendingDownloads,
  queue,
  removeFromInbox,
  savedIds,
  showOf,
  subscriptions,
} from "./state.ts";
import { EpisodeScreen } from "./ui/episode_screen.tsx";

/** Opens an episode's page; the back button returns to where it was opened. */
export function openEpisode(e: Episode): void {
  detailEpisodeId.value = e.id;
  pushView(() => (detailEpisodeId.value = undefined));
}

/** An episode's page, for the episode in `detailEpisodeId`. */
export function EpisodeDetail() {
  // The episode's menu is open. Android's back button closes it.
  const [menu, setMenu] = useState(false);
  const e = findEpisode(detailEpisodeId.value);
  if (!e) return null;
  const show = showOf(e);
  const current = nowPlaying.value?.id === e.id;
  /** For actions the page offers as well as its menu: closes the menu. */
  const leaveMenu = () => {
    if (menu) back();
  };
  // The Inbox only lists subscribed shows' episodes.
  const inboxApplies = subscriptions.ids.value.has(show.id) &&
    !isSampleShow(show.id);
  return (
    <EpisodeScreen
      episode={e}
      show={show}
      isNew={newIds.value.has(e.id)}
      current={current}
      playing={playing.value}
      saved={savedIds.value.has(e.id)}
      // One waiting its turn shows as a download at 0%.
      downloadProgress={downloading.value.get(e.id) ??
        (pendingDownloads.value.has(e.id) ? 0 : undefined)}
      queued={queue.ids.value.has(e.id)}
      favorite={favorites.ids.value.has(e.id)}
      inInbox={inboxApplies ? inboxIds.ids.value.has(e.id) : undefined}
      menu={menu}
      onOpenMenu={() => {
        setMenu(true);
        pushView(() => setMenu(false));
      }}
      onCloseMenu={() => back()}
      onBack={back}
      onShare={() => {
        leaveMenu();
        void shareEpisode(e, show);
      }}
      onOpenShow={() => {
        const open = () => {
          // Usually opened from the show's page, which is right underneath.
          if (detailShow.value?.id === show.id) back();
          else backThen(() => openShow(show));
        };
        // From the menu: once that has closed.
        if (menu) backThen(open);
        else open();
      }}
      onPlay={() => {
        leaveMenu();
        if (current) togglePlay();
        else play(e);
      }}
      onToggleDownload={() => {
        leaveMenu();
        void toggleDownload(e);
      }}
      onToggleQueue={() => {
        leaveMenu();
        toggleQueued(e);
      }}
      onQueue={(where) => {
        leaveMenu();
        addToQueue(e, where);
      }}
      onTogglePlayed={() => {
        leaveMenu();
        togglePlayed(e);
      }}
      onToggleFavorite={() => {
        leaveMenu();
        favorites.toggle(e.id);
      }}
      onToggleInbox={() => {
        leaveMenu();
        if (inboxIds.ids.value.has(e.id)) removeFromInbox([e]);
        else addToInbox([e]);
      }}
    />
  );
}
