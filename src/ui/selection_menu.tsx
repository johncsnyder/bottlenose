import { pluralize } from "../episodes.ts";
import { sheetSwipe } from "./sheet_swipe.ts";

/**
 * The menu of actions for a group of selected episodes, as a sheet that
 * slides up over the screen. It has only the actions that make sense for
 * several episodes at once: saving for offline (or removing downloads),
 * adding to the queue (or taking out of it), marking played (or unplayed),
 * archiving (or unarchiving) and taking out of the Inbox. Tapping outside
 * it, swiping it down, or pressing Escape, closes it.
 */
export function SelectionMenu(
  {
    count,
    allSaved,
    allQueued,
    allPlayed,
    allArchived,
    onClose,
    onToggleDownload,
    onToggleQueue,
    onTogglePlayed,
    onToggleArchive,
    onRemoveFromInbox,
  }: {
    /** How many episodes are selected. */
    count: number;
    /** Every selected episode is on the device: offer to remove them. */
    allSaved: boolean;
    /** Every selected episode is in the queue: offer to take them out. */
    allQueued: boolean;
    /** Every selected episode is played: offer to mark them unplayed. */
    allPlayed: boolean;
    /** Every selected episode is archived: offer to unarchive them. */
    allArchived: boolean;
    onClose: () => void;
    /** Saves the ones not yet saved, or removes them all if `allSaved`. */
    onToggleDownload: () => void;
    /** Queues the ones not yet queued, or takes them all out if `allQueued`. */
    onToggleQueue: () => void;
    /** Marks them played, or all of them unplayed if `allPlayed`. */
    onTogglePlayed: () => void;
    /** Archives them, or unarchives them all if `allArchived`. */
    onToggleArchive: () => void;
    /** Takes them out of the Inbox. */
    onRemoveFromInbox: () => void;
  },
) {
  return (
    <div class="sheet-scrim" onClick={onClose}>
      <div
        class="sheet"
        role="dialog"
        aria-modal="true"
        aria-label={`Options for ${pluralize(count, "selected episode")}`}
        // Clicks inside the sheet aren't clicks on the scrim behind it.
        onClick={(ev) => ev.stopPropagation()}
        onKeyDown={(ev) => ev.key === "Escape" && onClose()}
        {...sheetSwipe(onClose)}
      >
        <div class="sheet-head">
          <div class="sheet-head-text">
            <div class="sheet-title">
              {pluralize(count, "episode")} selected
            </div>
          </div>
        </div>
        <button
          type="button"
          class="sheet-action"
          // Focus starts on the first action; without scrolling (the sheet is
          // still sliding in) and only once.
          ref={(b) => {
            if (b && !b.closest(".sheet")?.contains(document.activeElement)) {
              b.focus({ preventScroll: true });
            }
          }}
          onClick={onToggleDownload}
        >
          <i>{allSaved ? "download_done" : "download"}</i>
          <span>{allSaved ? "Remove downloads" : "Save for offline"}</span>
        </button>
        <button type="button" class="sheet-action" onClick={onToggleQueue}>
          <i>{allQueued ? "playlist_remove" : "playlist_add"}</i>
          <span>{allQueued ? "Remove from queue" : "Add to queue"}</span>
        </button>
        <button type="button" class="sheet-action" onClick={onTogglePlayed}>
          <i>{allPlayed ? "remove_done" : "done_all"}</i>
          <span>{allPlayed ? "Mark unplayed" : "Mark played"}</span>
        </button>
        <button type="button" class="sheet-action" onClick={onToggleArchive}>
          <i>{allArchived ? "unarchive" : "archive"}</i>
          <span>{allArchived ? "Unarchive" : "Archive"}</span>
        </button>
        <button type="button" class="sheet-action" onClick={onRemoveFromInbox}>
          <i class="fill">inbox</i>
          <span>Remove from Inbox</span>
        </button>
      </div>
    </div>
  );
}
