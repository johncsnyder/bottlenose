import type { Episode } from "../episodes.ts";
import type { Show } from "../shows.ts";
import { ShowArt } from "./show_art.tsx";

/**
 * An episode's menu of actions, as a sheet that slides up over the screen:
 * play, save for offline (or remove), share, and archive (or unarchive).
 * Tapping outside it, or pressing Escape, closes it.
 */
export function EpisodeMenu(
  {
    episode: e,
    show,
    saved,
    downloadProgress,
    downloadPending = false,
    archived,
    onClose,
    onPlay,
    onToggleDownload,
    onShare,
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
    archived: boolean;
    onClose: () => void;
    onPlay: () => void;
    onToggleDownload: () => void;
    onShare: () => void;
    onToggleArchive: () => void;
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
          disabled={downloading || waiting}
          onClick={onToggleDownload}
        >
          <i>
            {saved
              ? "download_done"
              : downloading || waiting
              ? "downloading"
              : "download"}
          </i>
          <span>
            {saved
              ? "Remove download"
              : downloading
              ? `Saving… ${Math.round(downloadProgress * 100)}%`
              : waiting
              ? "Waiting to save…"
              : "Save for offline"}
          </span>
        </button>
        <button type="button" class="sheet-action" onClick={onShare}>
          <i>share</i>
          <span>Share</span>
        </button>
        <button type="button" class="sheet-action" onClick={onToggleArchive}>
          <i>{archived ? "unarchive" : "archive"}</i>
          <span>{archived ? "Unarchive" : "Archive"}</span>
        </button>
      </div>
    </div>
  );
}
