import {
  type Episode,
  type EpisodeGroup,
  type Filter,
  FILTERS,
  pluralize,
} from "../episodes.ts";
import type { Show } from "../shows.ts";
import { Chips } from "./chips.tsx";
import { EpisodeRow } from "./episode_row.tsx";

/** Scrolling this close to the bottom (px) asks for older episodes. */
const LOAD_MORE_WITHIN = 200;

/** Inbox screen: episodes from subscribed shows, grouped by recency. */
export function InboxScreen(
  {
    newCount,
    refreshing,
    note,
    filter,
    groups,
    hasOlder,
    showOf,
    savedIds,
    downloading,
    onRefresh,
    onFilter,
    onShowOlder,
    onOpenEpisode,
    onToggleDownload,
  }: {
    newCount: number;
    refreshing: boolean;
    /** A message about the last refresh ("Couldn't refresh 2 shows"). */
    note?: string;
    filter: Filter;
    /** The episodes to list, already filtered and grouped. */
    groups: EpisodeGroup[];
    /** Older episodes exist beyond those listed. */
    hasOlder: boolean;
    showOf: (e: Episode) => Show;
    /** Episodes whose audio is on the device. */
    savedIds: ReadonlySet<string>;
    /** Fraction downloaded, 0..1, by episode id, for running downloads. */
    downloading: ReadonlyMap<string, number>;
    onRefresh: () => void;
    onFilter: (filter: Filter) => void;
    /** Asked for by the button, and by scrolling to the bottom. */
    onShowOlder: () => void;
    /** Opens the episode in the player (without starting it). */
    onOpenEpisode: (e: Episode) => void;
    onToggleDownload: (e: Episode) => void;
  },
) {
  return (
    <>
      <header class="screen-header">
        <h1>Inbox</h1>
        <span class="new-count">{newCount} new</span>
        <span class="max" />
        <button
          type="button"
          class="circle transparent"
          aria-label={refreshing ? "Refreshing" : "Refresh episodes"}
          aria-busy={refreshing}
          onClick={onRefresh}
        >
          <i class={refreshing ? "spinning" : undefined}>refresh</i>
        </button>
        <button
          type="button"
          class="circle transparent"
          aria-label="Search inbox"
        >
          <i>search</i>
        </button>
        <button type="button" class="circle transparent" aria-label="Sort">
          <i>sort</i>
        </button>
        <button
          type="button"
          class="circle transparent"
          aria-label="More options"
        >
          <i>more_vert</i>
        </button>
      </header>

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
      >
        {note && <p class="inbox-note" role="status">{note}</p>}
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
                saved={savedIds.has(e.id)}
                downloadProgress={downloading.get(e.id)}
                onOpen={() => onOpenEpisode(e)}
                onToggleDownload={() => onToggleDownload(e)}
              />
            ))}
          </section>
        ))}
        {groups.length === 0 && !hasOlder && (
          <p class="empty">Nothing here. Try another filter.</p>
        )}
        {/* Also the way to older episodes when the list is too short to scroll. */}
        {hasOlder && (
          <button type="button" class="border show-older" onClick={onShowOlder}>
            Show older episodes
          </button>
        )}
      </main>
    </>
  );
}
