import type { Episode } from "../episodes.ts";
import type { Show } from "../shows.ts";
import { ShowArt } from "./show_art.tsx";
import { sheetSwipe } from "./sheet_swipe.ts";

/**
 * An episode's menu of actions, as a sheet that slides up over the screen:
 * play, save for offline (or remove, or cancel while it downloads) and
 * share, then whichever of the rest the screen offers: the queue, played,
 * favorite, archive, the Inbox. Each of those is left out when its handler
 * isn't given. Tapping outside the
 * sheet, swiping it down, or pressing Escape, closes it.
 */
export function EpisodeMenu(
  {
    episode: e,
    show,
    saved,
    downloadProgress,
    downloadPending = false,
    inInbox = false,
    queued = false,
    played = false,
    favorite = false,
    archived = false,
    onClose,
    onPlay,
    onToggleDownload,
    onShare,
    onToggleInbox,
    onToggleQueue,
    onTogglePlayed,
    onToggleFavorite,
    onToggleArchive,
  }: {
    episode: Episode;
    show: Show;
    /** The audio is on the device. */
    saved: boolean;
    /** Fraction downloaded, 0..1, while a download is running. */
    downloadProgress?: number;
    /** Waiting for other downloads to finish before its own starts. */
    downloadPending?: boolean;
    inInbox?: boolean;
    queued?: boolean;
    played?: boolean;
    favorite?: boolean;
    archived?: boolean;
    onClose: () => void;
    onPlay: () => void;
    onToggleDownload: () => void;
    onShare: () => void;
    /** Adds the episode to the Inbox, or takes it out. */
    onToggleInbox?: () => void;
    onToggleQueue?: () => void;
    /** Marks the episode played, or unplayed if it already is. */
    onTogglePlayed?: () => void;
    onToggleFavorite?: () => void;
    onToggleArchive?: () => void;
  },
) {
  const downloading = downloadProgress !== undefined;
  const waiting = downloadPending && !downloading && !saved;
  return (
    <div class="sheet-scrim" onClick={onClose}>
      <div
        class="sheet"
        role="dialog"
        aria-modal="true"
        aria-label={`Options for ${e.title}`}
        // Clicks inside the sheet aren't clicks on the scrim behind it.
        onClick={(ev) => ev.stopPropagation()}
        onKeyDown={(ev) => ev.key === "Escape" && onClose()}
        {...sheetSwipe(onClose)}
      >
        <div class="sheet-head">
          <ShowArt show={show} class="small" />
          <div class="sheet-head-text">
            <div class="sheet-sub">{show.name}</div>
            <div class="sheet-title">{e.title}</div>
          </div>
        </div>
        <button
          type="button"
          class="sheet-action"
          // Focus starts on the first action, for keyboards and screen readers.
          // Without scrolling: the sheet is still below the screen as it
          // slides in, and focusing it would drag the whole app up to meet it.
          // And only once, not on every re-render (a download's progress).
          ref={(b) => {
            if (b && !b.closest(".sheet")?.contains(document.activeElement)) {
              b.focus({ preventScroll: true });
            }
          }}
          onClick={onPlay}
        >
          <i class="fill">play_arrow</i>
          <span>Play</span>
        </button>
        <button
          type="button"
          class="sheet-action"
          aria-busy={downloading || waiting}
          onClick={onToggleDownload}
        >
          <i>
            {saved
              ? "download_done"
              : downloading || waiting
              ? "cancel"
              : "download"}
          </i>
          <span>
            {saved
              ? "Remove download"
              : downloading
              ? `Cancel download (${Math.round(downloadProgress * 100)}%)`
              : waiting
              ? "Cancel download"
              : "Save for offline"}
          </span>
        </button>
        <button type="button" class="sheet-action" onClick={onShare}>
          <i>share</i>
          <span>Share</span>
        </button>
        {onToggleQueue && (
          <button type="button" class="sheet-action" onClick={onToggleQueue}>
            <i>{queued ? "playlist_add_check" : "playlist_add"}</i>
            <span>{queued ? "Remove from queue" : "Add to queue"}</span>
          </button>
        )}
        {onTogglePlayed && (
          <button type="button" class="sheet-action" onClick={onTogglePlayed}>
            <i>{played ? "remove_done" : "done_all"}</i>
            <span>{played ? "Mark unplayed" : "Mark played"}</span>
          </button>
        )}
        {onToggleFavorite && (
          <button type="button" class="sheet-action" onClick={onToggleFavorite}>
            <i class={favorite ? "fill" : undefined}>star</i>
            <span>
              {favorite ? "Remove from favorites" : "Add to favorites"}
            </span>
          </button>
        )}
        {onToggleArchive && (
          <button type="button" class="sheet-action" onClick={onToggleArchive}>
            <i>{archived ? "unarchive" : "archive"}</i>
            <span>{archived ? "Unarchive" : "Archive"}</span>
          </button>
        )}
        {onToggleInbox && (
          <button type="button" class="sheet-action" onClick={onToggleInbox}>
            <i class={inInbox ? "fill" : undefined}>
              {inInbox ? "inbox" : "move_to_inbox"}
            </i>
            <span>{inInbox ? "Remove from Inbox" : "Add to Inbox"}</span>
          </button>
        )}
      </div>
    </div>
  );
}
