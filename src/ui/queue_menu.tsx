import { pluralize } from "../episodes.ts";
import { sheetSwipe } from "./sheet_swipe.ts";

/**
 * The Queue's own menu, as a sheet that slides up over the screen: what can
 * be done with every episode up next at once. Saving them all for offline,
 * and clearing the queue. Tapping outside the sheet, swiping it down, or
 * pressing Escape, closes it.
 */
export function QueueMenu(
  { count, toDownload, onClose, onDownloadAll, onClear }: {
    /** How many episodes are up next. */
    count: number;
    /** How many of them aren't on the device, nor on their way to it. */
    toDownload: number;
    onClose: () => void;
    /** Saves those for offline. */
    onDownloadAll: () => void;
    /** Empties the queue. */
    onClear: () => void;
  },
) {
  return (
    <div class="sheet-scrim" onClick={onClose}>
      <div
        class="sheet"
        role="dialog"
        aria-modal="true"
        aria-label="Queue options"
        // Clicks inside the sheet aren't clicks on the scrim behind it.
        onClick={(ev) => ev.stopPropagation()}
        onKeyDown={(ev) => ev.key === "Escape" && onClose()}
        // Focus starts on the first action that can be taken; without
        // scrolling (the sheet is still sliding in) and only once.
        ref={(sheet) => {
          if (sheet && !sheet.contains(document.activeElement)) {
            sheet.querySelector<HTMLButtonElement>("button:enabled")?.focus({
              preventScroll: true,
            });
          }
        }}
        {...sheetSwipe(onClose)}
      >
        <div class="sheet-head">
          <div class="sheet-head-text">
            <div class="sheet-title">Queue</div>
            <div class="sheet-sub">
              {pluralize(count, "episode")} up next
              {toDownload > 0 && ` · ${toDownload} not downloaded`}
            </div>
          </div>
        </div>
        <button
          type="button"
          class="sheet-action"
          disabled={toDownload === 0}
          onClick={onDownloadAll}
        >
          <i>download</i>
          <span>Download all</span>
        </button>
        <button
          type="button"
          class="sheet-action"
          disabled={count === 0}
          onClick={onClear}
        >
          <i>playlist_remove</i>
          <span>Clear queue</span>
        </button>
      </div>
    </div>
  );
}
