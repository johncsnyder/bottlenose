import {
  type Episode,
  type EpisodeGroup,
  type Filter,
  FILTERS,
  isPlayed,
  pluralize,
} from "../episodes.ts";
import type { Show } from "../shows.ts";
import { Chips } from "./chips.tsx";
import { EpisodeMenu } from "./episode_menu.tsx";
import { EpisodeRow } from "./episode_row.tsx";
import { pullToRefresh } from "./pull_refresh.ts";
import { pulseTappedIcon } from "./pulse.ts";
import { InboxMenu } from "./inbox_menu.tsx";
import { SelectionMenu } from "./selection_menu.tsx";

/** Scrolling this close to the bottom (px) asks for older episodes. */
const LOAD_MORE_WITHIN = 200;

/**
 * Inbox screen: episodes from subscribed shows, grouped by recency. Each
 * row's "more" button opens that episode's menu of actions. Pressing and
 * holding a row starts a selection: the header then counts the selected
 * episodes and offers a menu of actions for all of them. The search button
 * swaps the header for a search box (`search` is then set), which its X or
 * the Escape key closes. Pulling the list down from its top refreshes, as
 * the refresh button does.
 */
export function InboxScreen(
  {
    newCount,
    refreshing,
    filter,
    groups,
    hasOlder,
    showOf,
    newIds,
    savedIds,
    downloading,
    pendingIds,
    archivedIds,
    queuedIds,
    favoriteIds,
    currentId,
    playing = false,
    menu,
    selectedIds,
    selectionMenu = false,
    inboxMenu = false,
    downloadCount,
    filterCount,
    unplayedCount,
    unarchivedCount,
    onOpenInboxMenu,
    onMarkAllPlayed,
    onArchiveAll,
    onRemoveDownloads,
    search,
    onRefresh,
    onOpenSearch,
    onSearch,
    onCloseSearch,
    onFilter,
    onShowOlder,
    onOpenEpisode,
    onOpenMenu,
    onCloseMenu,
    onPlay,
    onToggleDownload,
    onShare,
    onRemoveFromInbox,
    onToggleQueue,
    onQueue,
    onTogglePlayed,
    onToggleFavorite,
    onToggleArchive,
    onOpenShow,
    onSelectStart,
    onToggleSelect,
    onClearSelection,
    onOpenSelectionMenu,
    onToggleQueueSelected,
    onTogglePlayedSelected,
    onRemoveSelectedFromInbox,
    onToggleDownloadSelected,
    onToggleArchiveSelected,
  }: {
    newCount: number;
    refreshing: boolean;
    filter: Filter;
    /** The episodes to list, already filtered and grouped. */
    groups: EpisodeGroup[];
    /** Older episodes exist beyond those listed. */
    hasOlder: boolean;
    showOf: (e: Episode) => Show;
    /** Episodes marked new. */
    newIds: ReadonlySet<string>;
    /** Episodes whose audio is on the device. */
    savedIds: ReadonlySet<string>;
    /** Fraction downloaded, 0..1, by episode id, for running downloads. */
    downloading: ReadonlyMap<string, number>;
    /** Episodes waiting their turn to download. */
    pendingIds: ReadonlySet<string>;
    /** Episodes the user has archived. */
    archivedIds: ReadonlySet<string>;
    /** Episodes in the queue. */
    queuedIds: ReadonlySet<string>;
    favoriteIds: ReadonlySet<string>;
    /** The episode loaded in the player, if any. */
    currentId?: string;
    /** The player is playing. */
    playing?: boolean;
    /** The episode whose menu of actions is open, if any. */
    menu?: Episode;
    /**
     * The selected episodes, while rows are being selected (after a long
     * press on one); unset otherwise.
     */
    selectedIds?: ReadonlySet<string>;
    /** The menu of actions for the selected episodes is open. */
    selectionMenu?: boolean;
    /** The Inbox's own menu (the header's "more" button) is open. */
    inboxMenu?: boolean;
    /**
     * How many of the episodes under the chosen filter are downloaded, or
     * being: what that menu's "Remove all downloads" would remove.
     */
    downloadCount: number;
    /** How many episodes are under the chosen filter, for that menu. */
    filterCount: number;
    /** How many of them aren't played: what "Mark all played" would mark. */
    unplayedCount: number;
    /** How many of them aren't archived: what "Archive all" would archive. */
    unarchivedCount: number;
    /** Marks every episode under the chosen filter played. */
    onMarkAllPlayed: () => void;
    /** Archives every episode under the chosen filter. */
    onArchiveAll: () => void;
    onOpenInboxMenu: () => void;
    /** Removes those downloads. */
    onRemoveDownloads: () => void;
    /**
     * The search box's text, while the Inbox is being searched; leave unset
     * otherwise.
     */
    search?: string;
    onRefresh: () => void;
    onOpenSearch: () => void;
    /** The search box's text changed. */
    onSearch: (query: string) => void;
    onCloseSearch: () => void;
    onFilter: (filter: Filter) => void;
    /** Asked for by the button, and by scrolling to the bottom. */
    onShowOlder: () => void;
    /** Opens the episode in the player (without starting it). */
    onOpenEpisode: (e: Episode) => void;
    /** Opens an episode's menu (its "more" button). */
    onOpenMenu: (e: Episode) => void;
    onCloseMenu: () => void;
    /**
     * Plays the episode: from its menu, or its row's play button, which
     * pauses and resumes the one that's playing.
     */
    onPlay: (e: Episode) => void;
    onToggleDownload: (e: Episode) => void;
    onShare: (e: Episode) => void;
    /** Takes the episode out of the Inbox altogether. */
    onRemoveFromInbox: (e: Episode) => void;
    onToggleQueue: (e: Episode) => void;
    /** Queues the episode to play next, or after everything else queued. */
    onQueue: (e: Episode, where: "next" | "last") => void;
    /** Marks the episode played, or unplayed if it already is. */
    onTogglePlayed: (e: Episode) => void;
    onToggleFavorite: (e: Episode) => void;
    onToggleArchive: (e: Episode) => void;
    /** Opens the page of the episode's show (from its menu). */
    onOpenShow: (e: Episode) => void;
    /** A row was pressed and held: start selecting, with that episode. */
    onSelectStart: (e: Episode) => void;
    /** A row was tapped while selecting. */
    onToggleSelect: (e: Episode) => void;
    onClearSelection: () => void;
    onOpenSelectionMenu: () => void;
    /** Saves the selected episodes, or removes them if all are saved. */
    onToggleDownloadSelected: () => void;
    /** Queues the selected episodes, or takes them out if all are queued. */
    onToggleQueueSelected: () => void;
    /** Marks the selected episodes played, or unplayed if all are played. */
    onTogglePlayedSelected: () => void;
    /** Archives the selected episodes, or unarchives if all are archived. */
    onToggleArchiveSelected: () => void;
    /** Takes the selected episodes out of the Inbox. */
    onRemoveSelectedFromInbox: () => void;
  },
) {
  return (
    <>
      {selectedIds
        ? (
          <header class="screen-header selecting" onClick={pulseTappedIcon}>
            <button
              type="button"
              class="circle transparent"
              aria-label="Cancel selection"
              onClick={onClearSelection}
            >
              <i>close</i>
            </button>
            {/* no-margin: Beer adds space above a heading that follows something. */}
            <h1 class="no-margin" aria-live="polite">
              {selectedIds.size} selected
            </h1>
            <span class="max" />
            <button
              type="button"
              class="circle transparent"
              aria-label="Actions for the selected episodes"
              aria-haspopup="dialog"
              onClick={onOpenSelectionMenu}
            >
              <i>more_vert</i>
            </button>
          </header>
        )
        : search !== undefined
        ? (
          <header class="screen-header searching" onClick={pulseTappedIcon}>
            <div class={search ? "show-search-box active" : "show-search-box"}>
              <i aria-hidden="true">search</i>
              <input
                type="search"
                aria-label="Search the Inbox"
                placeholder="Search episodes"
                value={search}
                // Focus once, when the box appears.
                ref={(el) => {
                  if (el && !el.dataset.focused) {
                    el.dataset.focused = "true";
                    el.focus();
                  }
                }}
                onInput={(ev) => onSearch(ev.currentTarget.value)}
                onKeyDown={(ev) => ev.key === "Escape" && onCloseSearch()}
              />
              <button
                type="button"
                class="circle small"
                aria-label="Close search"
                onClick={onCloseSearch}
              >
                <i>close</i>
              </button>
            </div>
          </header>
        )
        : (
          <header class="screen-header" onClick={pulseTappedIcon}>
            <h1>Inbox</h1>
            <span class="new-count">{newCount} new</span>
            <span class="max" />
            <button
              type="button"
              class="circle transparent"
              aria-label={refreshing ? "Refreshing" : "Refresh episodes"}
              aria-busy={refreshing}
              // Out of use, and greyed, while a refresh runs.
              disabled={refreshing}
              onClick={onRefresh}
            >
              <i>refresh</i>
              {/* Goes round the icon while the feeds load. */}
              {refreshing && <span class="refresh-ring" aria-hidden="true" />}
            </button>
            <button
              type="button"
              class="circle transparent"
              aria-label="Search inbox"
              onClick={onOpenSearch}
            >
              <i>search</i>
            </button>
            <button
              type="button"
              class="circle transparent"
              aria-label="More options"
              aria-haspopup="dialog"
              onClick={onOpenInboxMenu}
            >
              <i>more_vert</i>
            </button>
          </header>
        )}

      <Chips
        label="Filter episodes"
        options={FILTERS}
        value={filter}
        onChange={onFilter}
      />

      <main
        class="episode-list"
        onScroll={(ev) => {
          const el = ev.currentTarget;
          const left = el.scrollHeight - el.scrollTop - el.clientHeight;
          if (hasOlder && left < LOAD_MORE_WITHIN) onShowOlder();
        }}
        {...pullToRefresh(
          onRefresh,
          !refreshing && !selectedIds &&
            search === undefined,
        )}
      >
        {/* Comes down with a pull on the list (ui/pull_refresh.ts). */}
        <div class="pull-indicator" aria-hidden="true">
          <i>refresh</i>
        </div>
        {groups.map((g) => (
          <section key={g.label} class="no-margin">
            <div class="group-heading">
              <h2>{g.label}</h2>
              <span>{pluralize(g.episodes.length, "episode")}</span>
            </div>
            {g.episodes.map((e) => (
              <EpisodeRow
                key={e.id}
                episode={e}
                show={showOf(e)}
                isNew={newIds.has(e.id)}
                saved={savedIds.has(e.id)}
                downloadProgress={downloading.get(e.id)}
                downloadPending={pendingIds.has(e.id)}
                current={currentId === e.id}
                playing={playing}
                queued={queuedIds.has(e.id)}
                archived={archivedIds.has(e.id)}
                onOpen={() => onOpenEpisode(e)}
                selected={selectedIds?.has(e.id)}
                onPlay={() => onPlay(e)}
                onToggleDownload={() => onToggleDownload(e)}
                onToggleQueue={() => onToggleQueue(e)}
                onToggleArchive={() => onToggleArchive(e)}
                onMore={() => onOpenMenu(e)}
                onLongPress={() => onSelectStart(e)}
                onToggleSelect={() => onToggleSelect(e)}
              />
            ))}
          </section>
        ))}
        {groups.length === 0 && !hasOlder &&
          (!search?.trim() && filter === "all"
            ? (
              <div class="inbox-empty">
                <span class="margarita-dolphin" aria-hidden="true" />
                <div class="inbox-empty-title">No episodes yet</div>
                <p>
                  Subscribe to a show and its new episodes will land here.
                </p>
              </div>
            )
            : (
              <p class="empty">
                {search?.trim()
                  ? "No matches."
                  : filter === "archived"
                  ? "No archived episodes."
                  : filter === "new"
                  ? "No new episodes."
                  : filter === "favorites"
                  ? "No favorites yet. Star an episode to keep it here."
                  : "Nothing here. Try another filter."}
              </p>
            ))}
        {groups.length > 0 && !hasOlder && search === undefined && (
          <div class="inbox-end">
            <span class="margarita-dolphin" aria-hidden="true" />
            <p>Nothing to see here</p>
          </div>
        )}
        {/* Also the way to older episodes when the list is too short to scroll. */}
        {hasOlder && (
          <button
            type="button"
            class="border show-older"
            onClick={onShowOlder}
          >
            Show older episodes
          </button>
        )}
      </main>

      {menu && (
        <EpisodeMenu
          episode={menu}
          show={showOf(menu)}
          saved={savedIds.has(menu.id)}
          downloadProgress={downloading.get(menu.id)}
          downloadPending={pendingIds.has(menu.id)}
          archived={archivedIds.has(menu.id)}
          inInbox
          queued={queuedIds.has(menu.id)}
          played={isPlayed(menu)}
          favorite={favoriteIds.has(menu.id)}
          onClose={onCloseMenu}
          onPlay={() => onPlay(menu)}
          onToggleDownload={() => onToggleDownload(menu)}
          onShare={() => onShare(menu)}
          onToggleInbox={() => onRemoveFromInbox(menu)}
          onQueueNext={() => onQueue(menu, "next")}
          onQueueLast={() => onQueue(menu, "last")}
          onRemoveFromQueue={() => onToggleQueue(menu)}
          onTogglePlayed={() => onTogglePlayed(menu)}
          onToggleFavorite={() => onToggleFavorite(menu)}
          onToggleArchive={() => onToggleArchive(menu)}
          onOpenShow={() => onOpenShow(menu)}
        />
      )}

      {inboxMenu && (
        <InboxMenu
          filterLabel={FILTERS.find((f) => f.id === filter)?.label ?? ""}
          count={filterCount}
          unplayed={unplayedCount}
          unarchived={unarchivedCount}
          downloads={downloadCount}
          onClose={onCloseMenu}
          onMarkAllPlayed={onMarkAllPlayed}
          onArchiveAll={onArchiveAll}
          onRemoveDownloads={onRemoveDownloads}
        />
      )}
      {selectedIds && selectionMenu && (
        <SelectionMenu
          count={selectedIds.size}
          allSaved={[...selectedIds].every((id) => savedIds.has(id))}
          allQueued={[...selectedIds].every((id) => queuedIds.has(id))}
          allPlayed={groups.every((g) =>
            g.episodes.every((e) => !selectedIds.has(e.id) || isPlayed(e))
          )}
          allArchived={[...selectedIds].every((id) => archivedIds.has(id))}
          onClose={onCloseMenu}
          onToggleDownload={onToggleDownloadSelected}
          onToggleQueue={onToggleQueueSelected}
          onTogglePlayed={onTogglePlayedSelected}
          onToggleArchive={onToggleArchiveSelected}
          onRemoveFromInbox={onRemoveSelectedFromInbox}
        />
      )}
    </>
  );
}
