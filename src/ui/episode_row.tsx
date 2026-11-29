import { type Episode, isPlayed, timeLabel } from "../episodes.ts";
import type { Show } from "../shows.ts";
import { EpisodeActions } from "./episode_actions.tsx";
import { consumeLongPress, longPress } from "./long_press.ts";
import { ProgressMini } from "./progress_mini.tsx";
import { ShowArt } from "./show_art.tsx";

/**
 * An Inbox row: the show's artwork beside its name and the episode's title,
 * and below them the episode's bar of actions (`EpisodeActions`, as on a
 * show's page, without the Inbox button). A played episode is greyed out.
 * Tapping the artwork or text opens the episode in the player; pressing and
 * holding it starts a selection.
 *
 * While rows are being selected (`selected` is set), a check mark column
 * appears on the left, tapping the row selects or deselects it, and the bar
 * keeps only the time left.
 */
export function EpisodeRow(
  {
    episode: e,
    show,
    isNew,
    current = false,
    playing = false,
    saved,
    downloadProgress,
    downloadPending = false,
    queued = false,
    selected,
    onOpen,
    onPlay,
    onToggleDownload,
    onToggleQueue,
    onMore,
    onLongPress,
    onToggleSelect,
  }: {
    episode: Episode;
    show: Show;
    /** Marked new: it came into the Inbox and hasn't been played since. */
    isNew: boolean;
    /** This is the episode loaded in the player. */
    current?: boolean;
    /** The player is playing (only matters when `current`). */
    playing?: boolean;
    /** The audio is on the device. */
    saved: boolean;
    /** Fraction downloaded, 0..1, while a download is running. */
    downloadProgress?: number;
    /** Waiting for other downloads to finish before its own starts. */
    downloadPending?: boolean;
    /** The episode is in the queue. */
    queued?: boolean;
    /**
     * Whether this row is selected, while rows are being selected; leave
     * unset otherwise.
     */
    selected?: boolean;
    /** Opens the episode in the player. */
    onOpen: () => void;
    /** Plays the episode, or toggles play/pause when it's the current one. */
    onPlay: () => void;
    onToggleDownload: () => void;
    /** Adds the episode to the queue, or takes it out. */
    onToggleQueue: () => void;
    /** Opens the episode's menu of actions. */
    onMore: () => void;
    /** The row was pressed and held: start selecting, with this row. */
    onLongPress: () => void;
    /** The row was tapped while selecting. */
    onToggleSelect: () => void;
  },
) {
  const selecting = selected !== undefined;
  return (
    <article
      class={`episode no-margin${selecting ? " selecting" : ""}${
        selected ? " selected" : ""
      }${isPlayed(e) && !current ? " played" : ""}`}
    >
      <a
        class="episode-main"
        href={`#play-${e.id}`}
        {...(selecting
          ? {
            role: "checkbox",
            "aria-checked": selected,
            "aria-label": e.title,
          }
          : { "aria-label": `Open in player: ${e.title}, ${show.name}` })}
        {...longPress(() => !selecting && onLongPress())}
        onClick={(ev) => {
          ev.preventDefault();
          // The click that ends a long press has already been acted on.
          if (consumeLongPress(ev.currentTarget)) return;
          if (selecting) onToggleSelect();
          else onOpen();
        }}
      >
        {selecting && (
          <i class={selected ? "fill episode-check" : "episode-check"}>
            {selected ? "check_circle" : "radio_button_unchecked"}
          </i>
        )}
        <ShowArt show={show} class="large" />
        <div class="episode-text">
          <div class="episode-show">
            <span class="episode-show-name">{show.name}</span>
            {e.sizeMB > 0 && <span>{` · ${e.sizeMB} MB`}</span>}
            {isNew && <span class="sd-new">New</span>}
          </div>
          <div class="episode-title">{e.title}</div>
        </div>
      </a>
      {selecting
        ? (
          // No actions on one row while several are being chosen.
          <div class="sd-ep-actions">
            <div class="episode-meta">
              {e.progress > 0 && <ProgressMini progress={e.progress} />}
              <span>{timeLabel(e)}</span>
            </div>
          </div>
        )
        : (
          <EpisodeActions
            episode={e}
            current={current}
            playing={playing}
            saved={saved}
            downloading={downloadProgress !== undefined || downloadPending}
            downloadProgress={downloadProgress ??
              (downloadPending ? 0 : undefined)}
            queued={queued}
            onPlay={onPlay}
            onToggleDownload={onToggleDownload}
            onToggleQueue={onToggleQueue}
            onMore={onMore}
          />
        )}
    </article>
  );
}
