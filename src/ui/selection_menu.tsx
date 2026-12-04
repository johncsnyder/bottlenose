import { pluralize } from "../episodes.ts";
import { sheetSwipe } from "./sheet_swipe.ts";

/**
 * The menu of actions for a group of selected episodes, as a sheet that
 * slides up over the screen. It has only the actions that make sense for
 * several episodes at once: saving for offline (or removing downloads) and
 * archiving (or unarchiving). Tapping outside it, swiping it down, or
 * pressing Escape, closes it.
 */
export function SelectionMenu(
  { count, allSaved, allArchived, onClose, onToggleDownload, onToggleArchive }:
    {
      /** How many episodes are selected. */
      count: number;
      /** Every selected episode is on the device: offer to remove them. */
      allSaved: boolean;
      /** Every selected episode is archived: offer to unarchive them. */
      allArchived: boolean;
      onClose: () => void;
      /** Saves the ones not yet saved, or removes them all if `allSaved`. */
      onToggleDownload: () => void;
      /** Archives them, or unarchives them all if `allArchived`. */
      onToggleArchive: () => void;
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
        <button type="button" class="sheet-action" onClick={onToggleArchive}>
          <i>{allArchived ? "unarchive" : "archive"}</i>
          <span>{allArchived ? "Unarchive" : "Archive"}</span>
        </button>
      </div>
    </div>
  );
}
