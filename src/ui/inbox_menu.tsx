import { pluralize } from "../episodes.ts";
import { sheetSwipe } from "./sheet_swipe.ts";

/**
 * The Inbox's own menu, as a sheet that slides up over the screen: what can
 * be done with every episode listed under the chosen filter at once. Marking
 * them played, archiving them, and removing their downloads; each is out of
 * use when there is nothing for it to do. Tapping outside the sheet, swiping
 * it down, or pressing Escape, closes it.
 */
export function InboxMenu(
  {
    filterLabel,
    count,
    unplayed,
    unarchived,
    downloads,
    onClose,
    onMarkAllPlayed,
    onArchiveAll,
    onRemoveDownloads,
  }: {
    /** The chosen filter's name ("All", "Unplayed"). */
    filterLabel: string;
    /** How many episodes are under it. */
    count: number;
    /** How many of them aren't played. */
    unplayed: number;
    /** How many of them aren't archived. */
    unarchived: number;
    /** How many of them are downloaded, or being. */
    downloads: number;
    onClose: () => void;
    /** Marks the unplayed ones played. */
    onMarkAllPlayed: () => void;
    /** Archives the ones that aren't. */
    onArchiveAll: () => void;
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
            <div class="sheet-title">Inbox · {filterLabel}</div>
            <div class="sheet-sub">
              {pluralize(count, "episode")}
              {downloads > 0 && ` · ${downloads} downloaded`}
            </div>
          </div>
        </div>
        <button
          type="button"
          class="sheet-action"
          disabled={unplayed === 0}
          onClick={onMarkAllPlayed}
        >
          <i>done_all</i>
          <span>Mark all played</span>
        </button>
        <button
          type="button"
          class="sheet-action"
          disabled={unarchived === 0}
          onClick={onArchiveAll}
        >
          <i>archive</i>
          <span>Archive all</span>
        </button>
        <button
          type="button"
          class="sheet-action"
          disabled={downloads === 0}
          onClick={onRemoveDownloads}
        >
          <i>delete_sweep</i>
          <span>Remove all downloads</span>
        </button>
      </div>
    </div>
  );
}
