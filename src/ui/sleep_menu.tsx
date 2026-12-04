import { formatClock } from "../episodes.ts";
import { sheetSwipe } from "./sheet_swipe.ts";

/**
 * The sleep timer's menu, as a sheet that slides up over Now Playing: stop
 * playback after one of a few lengths of time, or at the end of the
 * episode. While a timer is set, the sheet says when it will stop, and
 * offers to turn it off; choosing again replaces it. Tapping outside the
 * sheet, swiping it down, or pressing Escape, closes it.
 */
export function SleepMenu(
  { minutes, left, atEpisodeEnd, onClose, onMinutes, onEpisodeEnd, onOff }: {
    /** The lengths of time offered, in minutes. */
    minutes: readonly number[];
    /** Seconds until a timed one stops playback; unset when there isn't one. */
    left?: number;
    /** Set to stop when the episode ends. */
    atEpisodeEnd: boolean;
    onClose: () => void;
    onMinutes: (minutes: number) => void;
    onEpisodeEnd: () => void;
    onOff: () => void;
  },
) {
  const on = left !== undefined || atEpisodeEnd;
  // Focus starts on the first action; without scrolling (the sheet is still
  // sliding in) and only once, not each second as the time left changes.
  const focusFirst = (b: HTMLButtonElement | null) => {
    if (b && !b.closest(".sheet")?.contains(document.activeElement)) {
      b.focus({ preventScroll: true });
    }
  };
  return (
    <div class="sheet-scrim" onClick={onClose}>
      <div
        class="sheet"
        role="dialog"
        aria-modal="true"
        aria-label="Sleep timer"
        // Clicks inside the sheet aren't clicks on the scrim behind it.
        onClick={(ev) => ev.stopPropagation()}
        onKeyDown={(ev) => ev.key === "Escape" && onClose()}
        {...sheetSwipe(onClose)}
      >
        <div class="sheet-head">
          <div class="sheet-head-text">
            <div class="sheet-title">Sleep timer</div>
            <div class="sheet-sub" aria-live="off">
              {left !== undefined
                ? `Stops playing in ${formatClock(left)}`
                : atEpisodeEnd
                ? "Stops playing at the end of this episode"
                : "Stop playing after…"}
            </div>
          </div>
        </div>
        {on && (
          <button
            type="button"
            class="sheet-action"
            ref={focusFirst}
            onClick={onOff}
          >
            <i>timer_off</i>
            <span>Turn off timer</span>
          </button>
        )}
        {minutes.map((m, i) => (
          <button
            key={m}
            type="button"
            class="sheet-action"
            ref={!on && i === 0 ? focusFirst : undefined}
            onClick={() => onMinutes(m)}
          >
            <i>timer</i>
            <span>{m === 60 ? "1 hour" : `${m} minutes`}</span>
          </button>
        ))}
        <button
          type="button"
          class="sheet-action"
          aria-pressed={atEpisodeEnd}
          onClick={onEpisodeEnd}
        >
          <i>{atEpisodeEnd ? "check" : "hourglass_bottom"}</i>
          <span>End of episode</span>
        </button>
      </div>
    </div>
  );
}
