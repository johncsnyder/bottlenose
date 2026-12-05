import type { Show } from "../shows.ts";
import { ShowArt } from "./show_art.tsx";
import { sheetSwipe } from "./sheet_swipe.ts";

/**
 * A show's menu of actions, as a sheet that slides up over the screen:
 * subscribe (or unsubscribe), new-episode notifications on or off, share,
 * and marking all its episodes played. Tapping outside the sheet, swiping
 * it down, or pressing Escape, closes it.
 */
export function ShowMenu(
  {
    show,
    author,
    subscribed,
    notifying,
    unplayed,
    onClose,
    onToggleSubscribe,
    onToggleNotify,
    onShare,
    onMarkAllPlayed,
  }: {
    show: Show;
    /** Host or publisher, under the show's name. */
    author?: string;
    subscribed: boolean;
    /** New-episode notifications are on for this show. */
    notifying: boolean;
    /** How many of the show's episodes aren't played. */
    unplayed: number;
    onClose: () => void;
    onToggleSubscribe: () => void;
    onToggleNotify: () => void;
    onShare: () => void;
    /** Marks the unplayed ones played. Out of use when there are none. */
    onMarkAllPlayed: () => void;
  },
) {
  return (
    <div class="sheet-scrim" onClick={onClose}>
      <div
        class="sheet"
        role="dialog"
        aria-modal="true"
        aria-label={`Options for ${show.name}`}
        // Clicks inside the sheet aren't clicks on the scrim behind it.
        onClick={(ev) => ev.stopPropagation()}
        onKeyDown={(ev) => ev.key === "Escape" && onClose()}
        {...sheetSwipe(onClose)}
      >
        <div class="sheet-head">
          <ShowArt show={show} class="small" />
          <div class="sheet-head-text">
            <div class="sheet-title">{show.name}</div>
            {author && <div class="sheet-sub">{author}</div>}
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
          onClick={onToggleSubscribe}
        >
          <i>{subscribed ? "remove_circle" : "add_circle"}</i>
          <span>{subscribed ? "Unsubscribe" : "Subscribe"}</span>
        </button>
        <button type="button" class="sheet-action" onClick={onToggleNotify}>
          <i>{notifying ? "notifications_off" : "notifications"}</i>
          <span>
            {notifying
              ? "Turn off notifications"
              : "Notify me about new episodes"}
          </span>
        </button>
        <button type="button" class="sheet-action" onClick={onShare}>
          <i>share</i>
          <span>Share</span>
        </button>
        <button
          type="button"
          class="sheet-action"
          disabled={unplayed === 0}
          onClick={onMarkAllPlayed}
        >
          <i>done_all</i>
          <span>Mark all played</span>
        </button>
      </div>
    </div>
  );
}
