import { useState } from "preact/hooks";
import { type Episode, groupByRecency, matchesFilter } from "./episodes.ts";
import { fuzzySearch } from "./fuzzy.ts";
import {
  downloadAll,
  refreshCooling,
  refreshing,
  refreshNote,
  refreshSubscriptions,
  toggleDownload,
} from "./library.ts";
import { back, backThen, pushView } from "./nav.ts";
import {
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
  toggleArchived,
} from "./state.ts";
import { InboxScreen } from "./ui/inbox_screen.tsx";

/** How long the dolphin splash animation runs (see .refresh-splash). */
const SPLASH_MS = 1200;

let splashFile: Promise<Blob> | undefined;

/**
 * A fresh address for the splash animation. The animation plays only once
 * per address a browser has loaded, so each showing gets its own, made from
 * the one copy of the file. Undefined if the file can't be had.
 */
async function splashAddress(): Promise<string | undefined> {
  splashFile ??= fetch("dolphin-splash.webp").then((res) => {
    if (!res.ok) throw new Error(`Splash returned ${res.status}`);
    return res.blob();
  });
  try {
    return URL.createObjectURL(await splashFile);
  } catch {
    splashFile = undefined; // try again next time
    return undefined;
  }
}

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
  // The dolphin splash plays once, start to finish, whenever a refresh is
  // asked for, however long the refresh itself takes.
  const [splash, setSplash] = useState<string>();
  const refresh = () => {
    void refreshSubscriptions();
    if (splash) return;
    void splashAddress().then((url) => {
      if (!url) return;
      setSplash(url);
      setTimeout(() => {
        setSplash(undefined);
        URL.revokeObjectURL(url);
      }, SPLASH_MS);
    });
  };
  const saved = savedIds.value;
  const shown = inboxWithin(days);
  const hasOlder = shown.length < inboxAll.value.length;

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
    matchesFilter(e, filter.value, saved, archived.ids.value);
  const listed = searching
    ? fuzzySearch(
      query!,
      inboxAll.value.filter(matchesChip),
      (e) => `${showOf(e).name} ${e.title}`,
    )
    : shown.filter(matchesChip);

  const picked = listed.filter((e) => selected?.has(e.id));
  /** Runs `action` once the selection menu and the selection have closed. */
  const afterSelection = (action: () => void) =>
    backThen(() => backThen(action));

  return (
    <InboxScreen
      newCount={newCount.value}
      refreshing={refreshing.value}
      note={refreshNote.value}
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
      newIds={newIds.ids.value}
      savedIds={saved}
      downloading={downloading.value}
      pendingIds={pendingDownloads.value}
      archivedIds={archived.ids.value}
      queuedIds={queue.ids.value}
      favoriteIds={favorites.ids.value}
      menu={listed.find((e) => e.id === menuId)}
      refreshDisabled={refreshCooling.value}
      splash={splash}
      onRefresh={refresh}
      selectedIds={selected}
      selectionMenu={selectionMenu}
      onFilter={(f) => {
        // A selection is of rows in the list on screen: it ends with it.
        if (selected) backThen(() => (filter.value = f));
        else filter.value = f;
      }}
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
      onTogglePlayed={(e) => {
        closeMenu();
        togglePlayed(e);
      }}
      onToggleFavorite={(e) => {
        closeMenu();
        favorites.toggle(e.id);
      }}
      onToggleArchive={(e) => {
        closeMenu();
        toggleArchived(e.id);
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
      onToggleArchiveSelected={() => {
        const ids = archived.ids.value;
        const allArchived = picked.every((e) => ids.has(e.id));
        const targets = picked.filter((e) => allArchived || !ids.has(e.id));
        afterSelection(() => {
          for (const e of targets) toggleArchived(e.id);
        });
      }}
    />
  );
}
