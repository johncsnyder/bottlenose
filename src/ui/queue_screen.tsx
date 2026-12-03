import {
  type Episode,
  formatMinutes,
  isStarted,
  pluralize,
  timeLabel,
} from "../episodes.ts";
import type { Show } from "../shows.ts";
import { PlayButton } from "./play_button.tsx";
import { ProgressMini } from "./progress_mini.tsx";
import { pulseTappedIcon } from "./pulse.ts";
import { reorderHandle } from "./reorder.ts";
import { ShowArt } from "./show_art.tsx";

/** Minutes of an episode still to play. */
const minutesLeft = (e: Episode) => Math.round(e.minutes * (1 - e.progress));

/**
 * Queue screen: the episode in the player, then the episodes lined up to
 * play after it, in order. An episode's handle drags it to another place (a
 * tap moves it up one), tapping the episode plays it now, and its X takes it
 * out. Under an episode's title: how far it's been played, if started, and
 * a tick if it's downloaded (or, while it downloads, how far it has got). The
 * X beside the episode in the player takes that one out, stopping
 * it. An empty queue shows the peaceful dolphin.
 */
export function QueueScreen(
  {
    current,
    playing,
    buffering,
    items,
    savedIds,
    downloading,
    pendingIds,
    showOf,
    onOpenPlayer,
    onTogglePlay,
    onEject,
    onPlay,
    onRemove,
    onMove,
    onClear,
  }: {
    /** The episode in the player, if any. */
    current?: Episode;
    playing: boolean;
    /** Audio is loading (only matters while `playing`). */
    buffering: boolean;
    /** The episodes up next, first to play first. */
    items: Episode[];
    /** Episodes whose audio is on the device. */
    savedIds: ReadonlySet<string>;
    /** Fraction downloaded, 0..1, by episode id, for running downloads. */
    downloading: ReadonlyMap<string, number>;
    /** Episodes waiting their turn to download. */
    pendingIds: ReadonlySet<string>;
    showOf: (e: Episode) => Show;
    onOpenPlayer: () => void;
    onTogglePlay: () => void;
    /** Takes the episode out of the player, stopping it. */
    onEject: () => void;
    /** Plays a queued episode now. */
    onPlay: (e: Episode) => void;
    onRemove: (e: Episode) => void;
    /** Moves a queued episode to position `to` (0 is next to play). */
    onMove: (e: Episode, to: number) => void;
    /** Empties the queue. */
    onClear: () => void;
  },
) {
  const total = items.reduce((sum, e) => sum + minutesLeft(e), 0);
  return (
    <>
      <header class="screen-header queue-header" onClick={pulseTappedIcon}>
        <div class="queue-heading">
          <h1>Queue</h1>
          <div class="queue-summary">
            {items.length
              ? `${pluralize(items.length, "episode")} up next · ${
                formatMinutes(total)
              }`
              : "Nothing up next"}
          </div>
        </div>
        <span class="max" />
        <button
          type="button"
          class="circle transparent"
          aria-label="Queue options"
          // Nothing in it yet: out of use until there is.
          disabled
        >
          <i>more_vert</i>
        </button>
      </header>

      <main class="queue">
        {current && (
          <section class="queue-now" aria-label="Now playing">
            <div class="queue-now-card">
              <div class="queue-now-row">
                <a
                  class="queue-now-info"
                  href="#player"
                  aria-label={`Open player: ${current.title}`}
                  onClick={(ev) => {
                    ev.preventDefault();
                    onOpenPlayer();
                  }}
                >
                  <ShowArt show={showOf(current)} class="queue-now-art" />
                  <div class="queue-now-text">
                    <div class="queue-now-label">Now playing</div>
                    <div class="queue-now-title">{current.title}</div>
                    <div class="queue-now-sub">
                      {showOf(current).name} · {timeLabel(current)}
                    </div>
                  </div>
                </a>
                <PlayButton
                  class="queue-now-play"
                  playing={playing}
                  buffering={buffering}
                  onToggle={onTogglePlay}
                />
              </div>
              <div class="mini-player-progress">
                <span
                  style={{ width: `${Math.round(current.progress * 100)}%` }}
                />
              </div>
            </div>
            <button
              type="button"
              class="circle transparent queue-remove"
              aria-label={`Remove from the player: ${current.title}`}
              onClick={(ev) => {
                pulseTappedIcon(ev);
                onEject();
              }}
            >
              <i>close</i>
            </button>
          </section>
        )}

        <div class="queue-up-next">
          <h2 id="queue-up-next">Up next</h2>
          {items.length > 0 && (
            <button type="button" class="queue-clear" onClick={onClear}>
              Clear
            </button>
          )}
        </div>

        <ol class="queue-list" aria-labelledby="queue-up-next">
          {items.map((e, i) => {
            const show = showOf(e);
            return (
              <li key={e.id}>
                <button
                  type="button"
                  class="queue-handle"
                  aria-label={i === 0
                    ? `Reorder ${e.title} (drag to move)`
                    : `Reorder ${e.title} (drag to move, or tap to move up)`}
                  {...reorderHandle(
                    (_from, to) => onMove(e, to),
                    () => i > 0 && onMove(e, i - 1),
                  )}
                >
                  <i>drag_indicator</i>
                </button>
                <button
                  type="button"
                  class="queue-item"
                  aria-label={`Play now: ${e.title}, ${show.name}`}
                  onClick={() => onPlay(e)}
                >
                  <ShowArt show={show} class="queue-art" />
                  <span class="queue-item-text">
                    <span class="queue-item-sub">
                      {show.name} · {timeLabel(e)}
                    </span>
                    <span class="queue-item-title">{e.title}</span>
                    {(isStarted(e) || savedIds.has(e.id) ||
                      downloading.has(e.id) || pendingIds.has(e.id)) && (
                      <span class="queue-item-status">
                        {isStarted(e) && <ProgressMini progress={e.progress} />}
                        {savedIds.has(e.id)
                          ? (
                            <span
                              class="downloaded-mark"
                              role="img"
                              aria-label="Downloaded"
                            >
                              <i aria-hidden="true">check</i>
                            </span>
                          )
                          : (downloading.has(e.id) || pendingIds.has(e.id)) && (
                            <DownloadPercent
                              progress={downloading.get(e.id)}
                            />
                          )}
                      </span>
                    )}
                  </span>
                </button>
                <button
                  type="button"
                  class="circle transparent queue-remove"
                  aria-label={`Remove from queue: ${e.title}`}
                  onClick={(ev) => {
                    pulseTappedIcon(ev);
                    onRemove(e);
                  }}
                >
                  <i>close</i>
                </button>
              </li>
            );
          })}
        </ol>

        {items.length === 0 && (
          <div class="queue-empty">
            <span class="peaceful-dolphin" aria-hidden="true" />
            <div class="queue-empty-title">Nothing up next</div>
            <p>
              Add episodes from your Inbox or a show’s page and they’ll play
              here in order.
            </p>
          </div>
        )}
      </main>
    </>
  );
}

/**
 * A download under way: how far it has got, as a percentage, in the accent
 * color as on the Inbox (greyed while it waits its turn, with no `progress`
 * yet). Where the tick goes once it's done.
 */
function DownloadPercent({ progress }: { progress?: number }) {
  const percent = Math.round((progress ?? 0) * 100);
  return (
    <span
      class={progress === undefined
        ? "download-percent pending"
        : "download-percent"}
      role="img"
      aria-label={progress === undefined
        ? "Waiting to download"
        : `Downloading ${percent}%`}
    >
      <i aria-hidden="true">downloading</i>
      {percent}%
    </span>
  );
}
