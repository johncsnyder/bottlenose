import { type Episode, isPlayed, timeLabel } from "../episodes.ts";
import type { Show } from "../shows.ts";
import { consumeLongPress, longPress } from "./long_press.ts";
import { ProgressMini } from "./progress_mini.tsx";
import { ShowArt } from "./show_art.tsx";

/**
 * An Inbox row: the show's artwork (which stands for its name), the title and
 * length, with a "more" button that opens the episode's menu. A played
 * episode is greyed out. Tapping the row opens the episode in the player;
 * pressing and holding it starts a selection.
 *
 * While rows are being selected (`selected` is set), a check mark column
 * appears on the left, tapping the row selects or deselects it, and the
 * "more" button is hidden.
 */
export function EpisodeRow(
  {
    episode: e,
    show,
    isNew,
    saved,
    downloadProgress,
    downloadPending = false,
    selected,
    onOpen,
    onMore,
    onLongPress,
    onToggleSelect,
  }: {
    episode: Episode;
    show: Show;
    /** Marked new: it came into the Inbox and hasn't been played since. */
    isNew: boolean;
    /** The audio is on the device. */
    saved: boolean;
    /** Fraction downloaded, 0..1, while a download is running. */
    downloadProgress?: number;
    /** Waiting for other downloads to finish before its own starts. */
    downloadPending?: boolean;
    /**
     * Whether this row is selected, while rows are being selected; leave
     * unset otherwise.
     */
    selected?: boolean;
    /** Opens the episode in the player. */
    onOpen: () => void;
    /** Opens the episode's menu of actions. */
    onMore: () => void;
    /** The row was pressed and held: start selecting, with this row. */
    onLongPress: () => void;
    /** The row was tapped while selecting. */
    onToggleSelect: () => void;
  },
) {
  const isDownloading = downloadProgress !== undefined;
  const selecting = selected !== undefined;
  return (
    <article
      class={`episode no-margin${selecting ? " selecting" : ""}${
        selected ? " selected" : ""
      }${isPlayed(e) ? " played" : ""}`}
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
          <div class="episode-title">{e.title}</div>
          <div class="episode-meta">
            {e.progress > 0 && <ProgressMini progress={e.progress} />}
            <span>{timeLabel(e)}</span>
            {e.sizeMB > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span>{e.sizeMB} MB</span>
              </>
            )}
            {isNew && (
              <>
                <span aria-hidden="true">·</span>
                <span class="episode-new">New</span>
              </>
            )}
            {saved && (
              <>
                <span aria-hidden="true">·</span>
                <span class="saved" role="img" aria-label="Saved for offline">
                  <i class="fill" aria-hidden="true">check_circle</i>
                </span>
              </>
            )}
            {downloadPending && !isDownloading && !saved && (
              <>
                <span aria-hidden="true">·</span>
                <span
                  class="saved downloading pending"
                  role="img"
                  aria-label="Waiting to download"
                >
                  <i aria-hidden="true">downloading</i>
                  0%
                </span>
              </>
            )}
            {isDownloading && (
              <>
                <span aria-hidden="true">·</span>
                <span
                  class="saved downloading"
                  role="img"
                  aria-label={`Downloading ${
                    Math.round(downloadProgress * 100)
                  }%`}
                >
                  <i aria-hidden="true">downloading</i>
                  {Math.round(downloadProgress * 100)}%
                </span>
              </>
            )}
          </div>
        </div>
      </a>
      {!selecting && (
        <button
          type="button"
          class="circle transparent episode-more"
          aria-label={`More options for ${e.title}`}
          aria-haspopup="dialog"
          onClick={onMore}
        >
          <i>more_vert</i>
        </button>
      )}
    </article>
  );
}
