import {
  type Episode,
  formatMinutes,
  formatPublished,
  isStarted,
  pluralize,
  timeLabel,
} from "../episodes.ts";
import type { Show } from "../shows.ts";
import { DownloadMark } from "./download_mark.tsx";
import { PlayButton } from "./play_button.tsx";
import { QueueMenu } from "./queue_menu.tsx";
import { ProgressMini } from "./progress_mini.tsx";
import { pulseTappedIcon } from "./pulse.ts";
import { reorderHandle } from "./reorder.ts";
import { ShowArt } from "./show_art.tsx";

/** Minutes of an episode still to play. */
const minutesLeft = (e: Episode) => Math.round(e.minutes * (1 - e.progress));

/**
 * Queue screen: the episode in the player, then the episodes lined up to
 * play after it, in order. An episode's handle drags it to another place (from
 * the keyboard, Enter moves it up one), tapping the episode plays it now, and its X takes it
 * out. Above an episode's title: its show and when it came out. Under it:
 * how far it's been played, if started, how long it is (or has left), and
 * a tick if it's downloaded (or, while it downloads, how far it has got);
 * the episode in the player has the same after its show and time. The
 * X beside the episode in the player takes that one out, stopping
 * it. The header's "more" button opens the queue's own menu: download all,
 * and clear. An empty queue shows the peaceful dolphin; after the last of a
 * queue with episodes in it, the happy one.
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
    menu = false,
    onOpenMenu,
    onCloseMenu,
    onDownloadAll,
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
    /** The queue's own menu (the header's "more" button) is open. */
    menu?: boolean;
    onOpenMenu: () => void;
    onCloseMenu: () => void;
    /** Saves for offline the episodes up next that aren't yet. */
    onDownloadAll: () => void;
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
  const toDownload =
    items.filter((e) =>
      !savedIds.has(e.id) && !downloading.has(e.id) && !pendingIds.has(e.id)
    ).length;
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
          aria-haspopup="dialog"
          // Its actions are for the episodes up next.
          disabled={items.length === 0}
          onClick={onOpenMenu}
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
                    <div class="queue-now-status">
                      <div class="queue-now-sub">
                        {showOf(current).name} · {timeLabel(current)}
                      </div>
                      <DownloadMark
                        saved={savedIds.has(current.id)}
                        progress={downloading.get(current.id)}
                        pending={pendingIds.has(current.id)}
                      />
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
                    : `Reorder ${e.title} (drag to move, or press Enter to move up)`}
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
                      {show.name} · {formatPublished(e.publishedAt)}
                    </span>
                    <span class="queue-item-title">{e.title}</span>
                    <span class="queue-item-status">
                      {isStarted(e) && <ProgressMini progress={e.progress} />}
                      <span class="queue-item-time">{timeLabel(e)}</span>
                      <DownloadMark
                        saved={savedIds.has(e.id)}
                        progress={downloading.get(e.id)}
                        pending={pendingIds.has(e.id)}
                      />
                    </span>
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

        {items.length > 0 && (
          <div class="queue-end">
            <span class="happy-dolphin" aria-hidden="true" />
            <p>What’s next?</p>
          </div>
        )}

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

      {menu && (
        <QueueMenu
          count={items.length}
          toDownload={toDownload}
          onClose={onCloseMenu}
          onDownloadAll={onDownloadAll}
          onClear={onClear}
        />
      )}
    </>
  );
}
