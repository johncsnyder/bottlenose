import {
  type Episode,
  FILTERS,
  groupByRecency,
  matchesFilter,
  pluralize,
  timeLabel,
} from "./episodes.ts";
import { openPlayer, play } from "./player.ts";
import { downloads, episodes, filter, newCount } from "./state.ts";

/** Inbox screen: new episodes from subscribed shows, grouped by recency. */
export function Inbox() {
  const dl = downloads.ids.value;
  const groups = groupByRecency(
    episodes.value.filter((e) => matchesFilter(e, filter.value, dl)),
  );

  return (
    <>
      <header class="screen-header">
        <h1>Inbox</h1>
        <span class="new-count">{newCount.value} new</span>
        <span class="max" />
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

      <main class="episode-list">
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
        {groups.length === 0 && (
          <p class="empty">Nothing here. Try another filter.</p>
        )}
      </main>
    </>
  );
}

function EpisodeRow(
  { episode: e, isDownloaded }: { episode: Episode; isDownloaded: boolean },
) {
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
        <Artwork episode={e} size="large" />
        <div class="episode-text">
          <div class="episode-show">{e.show}</div>
          <div class="episode-title">{e.title}</div>
          <div class="episode-meta">
            {e.progress > 0 && (
              <span class="progress-mini">
                <span style={{ width: `${Math.round(e.progress * 100)}%` }} />
              </span>
            )}
            <span>{timeLabel(e)}</span>
            <span aria-hidden="true">·</span>
            <span>{e.sizeMB} MB</span>
            {isDownloaded && <span class="saved">· Saved</span>}
          </div>
        </div>
      </a>
      <button
        type="button"
        class={isDownloaded ? "circle download" : "circle border download"}
        aria-label={`${
          isDownloaded ? "Remove download" : "Download"
        }: ${e.title}`}
        aria-pressed={isDownloaded}
        onClick={() => downloads.toggle(e.id)}
      >
        <i>{isDownloaded ? "check" : "download"}</i>
      </button>
    </article>
  );
}

/** Placeholder show artwork: the show's monogram on its color. */
export function Artwork(
  { episode: e, size }: { episode: Episode; size: "large" | "small" },
) {
  return (
    <div
      class={`artwork ${size}`}
      aria-hidden="true"
      style={{ background: e.art.bg, color: e.art.fg }}
    >
      {e.art.mono}
    </div>
  );
}
