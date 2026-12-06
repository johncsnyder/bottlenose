import type { Episode } from "../episodes.ts";
import type { Show } from "../shows.ts";
import { ShowArt } from "./show_art.tsx";
import { sheetSwipe } from "./sheet_swipe.ts";

/**
 * An episode's menu of actions, as a sheet that slides up over the screen:
 * save for offline (or remove, or cancel while it downloads), and whichever
 * of the rest the screen offers: play, share, the queue (play next or last,
 * or take it out), played, favorite, archive, the Inbox, and going to the
 * episode's own page or its show's, and showing what ads were found in it.
 * Each of those is left out when its
 * handler isn't given. Tapping outside the sheet, swiping it down, or
 * pressing Escape, closes it.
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
    onQueueNext,
    onQueueLast,
    onRemoveFromQueue,
    onTogglePlayed,
    onToggleFavorite,
    onToggleArchive,
    onOpenEpisode,
    onOpenShow,
    onShowAdInfo,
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
    onPlay?: () => void;
    onToggleDownload: () => void;
    onShare?: () => void;
    /** Adds the episode to the Inbox, or takes it out. */
    onToggleInbox?: () => void;
    /** Queues the episode to play next. Offered while it isn't queued. */
    onQueueNext?: () => void;
    /** Queues the episode after everything else in the queue. Likewise. */
    onQueueLast?: () => void;
    /** Offered in place of those two while the episode is queued. */
    onRemoveFromQueue?: () => void;
    /** Marks the episode played, or unplayed if it already is. */
    onTogglePlayed?: () => void;
    onToggleFavorite?: () => void;
    onToggleArchive?: () => void;
    /** Opens the episode's own page. */
    onOpenEpisode?: () => void;
    /** Opens the page of the episode's show. */
    onOpenShow?: () => void;
    /** Shows the ads found in the episode, and how each was found. */
    onShowAdInfo?: () => void;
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
        // Focus starts on the first action, for keyboards and screen readers.
        // Without scrolling: the sheet is still below the screen as it
        // slides in, and focusing it would drag the whole app up to meet it.
        // And only once, not on every re-render (a download's progress).
        ref={(sheet) => {
          if (sheet && !sheet.contains(document.activeElement)) {
            sheet.querySelector("button")?.focus({ preventScroll: true });
          }
        }}
        {...sheetSwipe(onClose)}
      >
        <div class="sheet-head">
          <ShowArt show={show} class="small" />
          <div class="sheet-head-text">
            <div class="sheet-sub">{show.name}</div>
            <div class="sheet-title">{e.title}</div>
          </div>
        </div>
        {onPlay && (
          <button type="button" class="sheet-action" onClick={onPlay}>
            <i class="fill">play_arrow</i>
            <span>Play</span>
          </button>
        )}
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
        {onShare && (
          <button type="button" class="sheet-action" onClick={onShare}>
            <i>share</i>
            <span>Share</span>
          </button>
        )}
        {!queued && onQueueNext && (
          <button type="button" class="sheet-action" onClick={onQueueNext}>
            <i>playlist_play</i>
            <span>Play next</span>
          </button>
        )}
        {!queued && onQueueLast && (
          <button type="button" class="sheet-action" onClick={onQueueLast}>
            <i>playlist_add</i>
            <span>Play last</span>
          </button>
        )}
        {queued && onRemoveFromQueue && (
          <button
            type="button"
            class="sheet-action"
            onClick={onRemoveFromQueue}
          >
            <i>playlist_remove</i>
            <span>Remove from queue</span>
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
        {onOpenEpisode && (
          <button type="button" class="sheet-action" onClick={onOpenEpisode}>
            <i>article</i>
            <span>Go to episode</span>
          </button>
        )}
        {onOpenShow && (
          <button type="button" class="sheet-action" onClick={onOpenShow}>
            <i>podcasts</i>
            <span>Go to show</span>
          </button>
        )}
        {onShowAdInfo && (
          <button type="button" class="sheet-action" onClick={onShowAdInfo}>
            <i>campaign</i>
            <span>Show ad info</span>
          </button>
        )}
      </div>
    </div>
  );
}
