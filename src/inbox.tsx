import {
  type Episode,
  FILTERS,
  groupByRecency,
  matchesFilter,
  pluralize,
  timeLabel,
} from "./episodes.ts";
import { useState } from "preact/hooks";
import {
  refreshing,
  refreshNote,
  refreshSubscriptions,
  toggleDownload,
} from "./library.ts";
import { openPlayer, play } from "./player.ts";
import { ShowArt } from "./show_art.tsx";
import {
  downloading,
  filter,
  INBOX_DAYS,
  inboxAll,
  inboxWithin,
  newCount,
  savedIds,
  showOf,
} from "./state.ts";

/** Scrolling this close to the bottom (px) loads older episodes. */
const LOAD_MORE_WITHIN = 200;

/**
 * Inbox screen: episodes from subscribed shows, grouped by recency. Shows
 * the last two weeks; scrolling to the bottom adds older ones.
 */
export function Inbox() {
  const [days, setDays] = useState(INBOX_DAYS);
  const dl = savedIds.value;
  const shown = inboxWithin(days);
  const hasOlder = shown.length < inboxAll.value.length;
  const groups = groupByRecency(
    shown.filter((e) => matchesFilter(e, filter.value, dl)),
  );

  /** Widens the window by two weeks at a time until it adds an episode. */
  const showOlder = () => {
    let next = days;
    do next += INBOX_DAYS; while (
      inboxWithin(next).length === shown.length &&
      inboxWithin(next).length < inboxAll.value.length
    );
    setDays(next);
  };

  return (
    <>
      <header class="screen-header">
        <h1>Inbox</h1>
        <span class="new-count">{newCount.value} new</span>
        <span class="max" />
        <button
          type="button"
          class="circle transparent"
          aria-label={refreshing.value ? "Refreshing" : "Refresh episodes"}
          aria-busy={refreshing.value}
          onClick={() => void refreshSubscriptions()}
        >
          <i class={refreshing.value ? "spinning" : undefined}>refresh</i>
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

      <div class="filter-chips" role="group" aria-label="Filter episodes">
        {FILTERS.map((f) => {
          const on = filter.value === f.id;
          return (
            <button
              type="button"
              key={f.id}
              class={on ? "chip selected" : "chip"}
              aria-pressed={on}
              onClick={() => (filter.value = f.id)}
            >
              {f.label}
            </button>
          );
        })}
      </div>

      <main
        class="episode-list"
        onScroll={(ev) => {
          const el = ev.currentTarget;
          const left = el.scrollHeight - el.scrollTop - el.clientHeight;
          if (hasOlder && left < LOAD_MORE_WITHIN) showOlder();
        }}
      >
        {refreshNote.value && (
          <p class="inbox-note" role="status">{refreshNote.value}</p>
        )}
        {groups.map((g) => (
          <section key={g.label} class="no-margin">
            <div class="group-heading">
              <h2>{g.label}</h2>
              <span>{pluralize(g.episodes.length, "episode")}</span>
            </div>
            {g.episodes.map((e) => (
              <EpisodeRow key={e.id} episode={e} isDownloaded={dl.has(e.id)} />
            ))}
          </section>
        ))}
        {groups.length === 0 && !hasOlder && (
          <p class="empty">Nothing here. Try another filter.</p>
        )}
        {/* Also the way to older episodes when the list is too short to scroll. */}
        {hasOlder && (
          <button type="button" class="border show-older" onClick={showOlder}>
            Show older episodes
          </button>
        )}
      </main>
    </>
  );
}

function EpisodeRow(
  { episode: e, isDownloaded }: { episode: Episode; isDownloaded: boolean },
) {
  const progress = downloading.value.get(e.id);
  const isDownloading = progress !== undefined;
  return (
    <article class="episode no-margin">
      <a
        class="episode-main"
        href={`#play-${e.id}`}
        aria-label={`Play ${e.title}`}
        onClick={(ev) => {
          ev.preventDefault();
          play(e);
          openPlayer();
        }}
      >
        <ShowArt show={showOf(e)} class="large" />
        <div class="episode-text">
          <div class="episode-show">{showOf(e).name}</div>
          <div class="episode-title">{e.title}</div>
          <div class="episode-meta">
            {e.progress > 0 && (
              <span class="progress-mini">
                <span style={{ width: `${Math.round(e.progress * 100)}%` }} />
              </span>
            )}
            <span>{timeLabel(e)}</span>
            {e.sizeMB > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span>{e.sizeMB} MB</span>
              </>
            )}
            {isDownloaded && <span class="saved">· Saved</span>}
            {isDownloading && (
              <span class="saved">
                · Downloading {Math.round(progress * 100)}%
              </span>
            )}
          </div>
        </div>
      </a>
      <button
        type="button"
        class={isDownloaded ? "circle download" : "circle border download"}
        aria-label={`${
          isDownloaded
            ? "Remove download"
            : isDownloading
            ? "Downloading"
            : "Download"
        }: ${e.title}`}
        aria-pressed={isDownloaded}
        aria-busy={isDownloading}
        onClick={() => void toggleDownload(e)}
      >
        <i>
          {isDownloaded ? "check" : isDownloading ? "downloading" : "download"}
        </i>
      </button>
    </article>
  );
}
