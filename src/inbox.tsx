import { useState } from "preact/hooks";
import { archive, toggleArchive } from "./archive.ts";
import {
  type Episode,
  groupByRecency,
  isPlayed,
  matchesFilter,
} from "./episodes.ts";
import { fuzzySearch } from "./fuzzy.ts";
import {
  downloadAll,
  refreshing,
  refreshSubscriptions,
  removeDownload,
  toggleDownload,
} from "./library.ts";
import { back, backThen, pushView } from "./nav.ts";
import { markAllPlayed } from "./played.ts";
import {
  addToQueue,
  cue,
  nowPlaying,
  openPlayer,
  play,
  playing,
  togglePlay,
  togglePlayed,
  toggleQueued,
} from "./player.ts";
import { shareEpisode } from "./share.ts";
import { openShow } from "./show_detail.tsx";
import {
  archived,
  downloading,
  favorites,
  filter,
  INBOX_DAYS,
  inboxAll,
  inboxWithin,
  newCount,
  newIds,
  pendingDownloads,
  queue,
  removeFromInbox,
  savedIds,
  showOf,
} from "./state.ts";
import { InboxScreen } from "./ui/inbox_screen.tsx";

/**
 * The Inbox tab: episodes from subscribed shows. Lists the last two weeks;
 * asking for older ones widens the window.
 */
export function Inbox() {
  const [days, setDays] = useState(INBOX_DAYS);
  // The episode whose menu is open. Android's back button closes the menu.
  const [menuId, setMenuId] = useState<string>();
  const closeMenu = () => back();
  /** For actions a row offers as well as its menu: closes the menu if open. */
  const leaveMenu = () => {
    if (menuId) back();
  };
  const currentId = nowPlaying.value?.id;
  // The episodes being selected (after a long press), and whether the menu
  // for them is open. The back button closes the menu, then the selection.
  const [selected, setSelected] = useState<ReadonlySet<string>>();
  const [selectionMenu, setSelectionMenu] = useState(false);
  const saved = savedIds.value;
  const shown = inboxWithin(days);
  // Favorites are listed however old: they are few, and kept to be found.
  // So are the new episodes, which the last two weeks' already include.
  const everything = filter.value === "favorites" || filter.value === "new";
  const hasOlder = !everything && shown.length < inboxAll.value.length;

  /** Widens the window by two weeks at a time until it adds an episode. */
  const showOlder = () => {
    let next = days;
    do next += INBOX_DAYS; while (
      inboxWithin(next).length === shown.length &&
      inboxWithin(next).length < inboxAll.value.length
    );
    setDays(next);
  };

  // The search box's text while searching (the back button ends it). A
  // search looks through the whole Inbox, not only the last two weeks, and
  // lists the best matches first.
  const [query, setQuery] = useState<string>();
  const searching = !!query?.trim();
  const matchesChip = (e: Episode) =>
    matchesFilter(e, filter.value, {
      downloaded: saved,
      archived: archived.ids.value,
      favorites: favorites.ids.value,
      fresh: newIds.value,
    });
  const listed = searching
    ? fuzzySearch(
      query!,
      inboxAll.value.filter(matchesChip),
      (e) => `${showOf(e).name} ${e.title}`,
    )
    : (everything ? inboxAll.value : shown).filter(matchesChip);

  // The Inbox's own menu (the header's "more" button), which the back button
  // closes. It acts on every episode under the chosen filter, not only those
  // listed so far (the last two weeks'); in a search, on what was found.
  const [inboxMenu, setInboxMenu] = useState(false);
  const underFilter = searching ? listed : inboxAll.value.filter(matchesChip);
  const withDownloads = underFilter.filter((e) =>
    saved.has(e.id) || downloading.value.has(e.id) ||
    pendingDownloads.value.has(e.id)
  );

  const picked = listed.filter((e) => selected?.has(e.id));
  /** Runs `action` once the selection menu and the selection have closed. */
  const afterSelection = (action: () => void) =>
    backThen(() => backThen(action));

  return (
    <InboxScreen
      newCount={newCount.value}
      refreshing={refreshing.value}
      filter={filter.value}
      groups={searching
        ? (listed.length ? [{ label: "Results", episodes: listed }] : [])
        : groupByRecency(listed)}
      hasOlder={hasOlder && !searching}
      search={query}
      onOpenSearch={() => {
        setQuery("");
        pushView(() => setQuery(undefined));
      }}
      onSearch={setQuery}
      onCloseSearch={() => back()}
      showOf={showOf}
      newIds={newIds.value}
      savedIds={saved}
      downloading={downloading.value}
      pendingIds={pendingDownloads.value}
      archivedIds={archived.ids.value}
      queuedIds={queue.ids.value}
      favoriteIds={favorites.ids.value}
      menu={listed.find((e) => e.id === menuId)}
      onRefresh={() => void refreshSubscriptions()}
      selectedIds={selected}
      selectionMenu={selectionMenu}
      onFilter={(f) => {
        // A selection is of rows in the list on screen: it ends with it.
        if (selected) backThen(() => (filter.value = f));
        else filter.value = f;
      }}
      inboxMenu={inboxMenu}
      downloadCount={withDownloads.length}
      filterCount={underFilter.length}
      unplayedCount={underFilter.filter((e) => !isPlayed(e)).length}
      unarchivedCount={underFilter.filter((e) => !archived.ids.value.has(e.id))
        .length}
      // Both say what they did in a notice that offers to undo it.
      onMarkAllPlayed={() => backThen(() => markAllPlayed(underFilter))}
      onArchiveAll={() => backThen(() => archive(underFilter))}
      onOpenInboxMenu={() => {
        setInboxMenu(true);
        pushView(() => setInboxMenu(false));
      }}
      onRemoveDownloads={() =>
        backThen(() => {
          for (const e of withDownloads) {
            void removeDownload(e).catch((err) =>
              console.warn("Download not removed", e.id, err)
            );
          }
        })}
      onShowOlder={showOlder}
      onOpenEpisode={(e) => {
        // Shows it in Now Playing; it starts when the user presses play.
        cue(e);
        openPlayer();
      }}
      onOpenMenu={(e) => {
        setMenuId(e.id);
        pushView(() => setMenuId(undefined));
      }}
      onCloseMenu={closeMenu}
      currentId={currentId}
      playing={playing.value}
      onPlay={(e) => {
        if (menuId) {
          closeMenu();
          play(e);
        } else if (e.id === currentId) togglePlay();
        else play(e);
      }}
      onToggleDownload={(e) => {
        leaveMenu();
        void toggleDownload(e);
      }}
      onShare={(e) => {
        closeMenu();
        void shareEpisode(e, showOf(e));
      }}
      onRemoveFromInbox={(e) => {
        closeMenu();
        removeFromInbox([e]);
      }}
      onToggleQueue={(e) => {
        leaveMenu();
        toggleQueued(e);
      }}
      onQueue={(e, where) => {
        closeMenu();
        addToQueue(e, where);
      }}
      // Closes the menu, then opens the page over the Inbox.
      onOpenShow={(e) => backThen(() => openShow(showOf(e)))}
      onTogglePlayed={(e) => {
        closeMenu();
        togglePlayed(e);
      }}
      onToggleFavorite={(e) => {
        closeMenu();
        favorites.toggle(e.id);
      }}
      onToggleArchive={(e) => {
        leaveMenu();
        toggleArchive(e);
      }}
      onSelectStart={(e) => {
        setSelected(new Set([e.id]));
        pushView(() => setSelected(undefined));
      }}
      onToggleSelect={(e) => {
        const next = new Set(selected);
        if (!next.delete(e.id)) next.add(e.id);
        // Deselecting the last one ends the selection.
        if (next.size) setSelected(next);
        else back();
      }}
      onClearSelection={() => back()}
      onOpenSelectionMenu={() => {
        setSelectionMenu(true);
        pushView(() => setSelectionMenu(false));
      }}
      onToggleDownloadSelected={() => {
        const allSaved = picked.every((e) => saved.has(e.id));
        // Remove them all, or save the ones that aren't saved yet.
        const targets = picked.filter((e) => allSaved || !saved.has(e.id));
        afterSelection(async () => {
          // Saving runs one at a time; the rest show as waiting meanwhile.
          if (!allSaved) return void downloadAll(targets);
          for (const e of targets) await toggleDownload(e);
        });
      }}
      onToggleQueueSelected={() => {
        const ids = queue.ids.value;
        const allQueued = picked.every((e) => ids.has(e.id));
        const targets = picked.filter((e) => allQueued || !ids.has(e.id));
        afterSelection(() => {
          // Added in the order listed, each after the last: played so too.
          if (allQueued) targets.forEach(toggleQueued);
          else targets.forEach((e) => addToQueue(e, "last"));
        });
      }}
      onTogglePlayedSelected={() => {
        const allPlayed = picked.every(isPlayed);
        const targets = picked.filter((e) => allPlayed || !isPlayed(e));
        afterSelection(() => targets.forEach(togglePlayed));
      }}
      onRemoveSelectedFromInbox={() =>
        afterSelection(() => removeFromInbox(picked))}
      onToggleArchiveSelected={() => {
        const ids = archived.ids.value;
        const allArchived = picked.every((e) => ids.has(e.id));
        const targets = picked.filter((e) => allArchived || !ids.has(e.id));
        afterSelection(() => {
          // Brought back one by one; archived together, to be undone so.
          if (allArchived) targets.forEach(toggleArchive);
          else archive(targets);
        });
      }}
    />
  );
}
