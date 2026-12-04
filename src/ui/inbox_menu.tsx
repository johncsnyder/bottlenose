import { pluralize } from "../episodes.ts";
import { sheetSwipe } from "./sheet_swipe.ts";

/**
 * The Inbox's own menu, as a sheet that slides up over the screen: what can
 * be done with every episode listed under the chosen filter at once. For
 * now, that is removing their downloads. Tapping outside the sheet, swiping
 * it down, or pressing Escape, closes it.
 */
export function InboxMenu(
  { filterLabel, downloads, onClose, onRemoveDownloads }: {
    /** The chosen filter's name ("All", "Unplayed"). */
    filterLabel: string;
    /** How many of the episodes under it are downloaded, or being. */
    downloads: number;
    onClose: () => void;
    /** Takes those downloads off the device. */
    onRemoveDownloads: () => void;
  },
) {
  return (
    <div class="sheet-scrim" onClick={onClose}>
      <div
        class="sheet"
        role="dialog"
        aria-modal="true"
        aria-label="Inbox options"
        // Clicks inside the sheet aren't clicks on the scrim behind it.
        onClick={(ev) => ev.stopPropagation()}
        onKeyDown={(ev) => ev.key === "Escape" && onClose()}
        {...sheetSwipe(onClose)}
      >
        <div class="sheet-head">
          <div class="sheet-head-text">
            <div class="sheet-title">Inbox · {filterLabel}</div>
            <div class="sheet-sub">
              {downloads
                ? `${pluralize(downloads, "downloaded episode")}`
                : "No downloaded episodes"}
            </div>
          </div>
        </div>
        <button
          type="button"
          class="sheet-action"
          disabled={downloads === 0}
          // Focus starts on the first action; without scrolling (the sheet is
          // still sliding in) and only once.
          ref={(b) => {
            if (b && !b.closest(".sheet")?.contains(document.activeElement)) {
              b.focus({ preventScroll: true });
            }
          }}
          onClick={onRemoveDownloads}
        >
          <i>delete_sweep</i>
          <span>Remove all downloads</span>
        </button>
      </div>
    </div>
  );
}
