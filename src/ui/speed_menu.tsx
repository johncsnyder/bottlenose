import { formatSpeed } from "../episodes.ts";
import { sheetSwipe } from "./sheet_swipe.ts";

/**
 * The playback speed's menu, as a sheet that slides up over Now Playing:
 * the speeds there are, slowest first, with the one in use ticked and tinted. Choosing
 * one plays at it. Tapping outside the sheet, swiping it down, or pressing
 * Escape, closes it.
 */
export function SpeedMenu(
  { speeds, value, onChoose, onClose }: {
    /** The speeds offered, as multiples of normal (1). */
    speeds: readonly number[];
    /** The speed in use. */
    value: number;
    onChoose: (speed: number) => void;
    onClose: () => void;
  },
) {
  return (
    <div class="sheet-scrim" onClick={onClose}>
      <div
        class="sheet"
        role="dialog"
        aria-modal="true"
        aria-label="Playback speed"
        // Clicks inside the sheet aren't clicks on the scrim behind it.
        onClick={(ev) => ev.stopPropagation()}
        onKeyDown={(ev) => ev.key === "Escape" && onClose()}
        {...sheetSwipe(onClose)}
      >
        <div class="sheet-head">
          <div class="sheet-head-text">
            <div class="sheet-title">Playback speed</div>
          </div>
        </div>
        {speeds.map((s) => (
          <button
            key={s}
            type="button"
            class={s === value ? "sheet-action chosen" : "sheet-action"}
            aria-pressed={s === value}
            // Focus starts on the speed in use, without scrolling: the sheet
            // is still sliding in.
            ref={s === value
              ? (b) => b?.focus({ preventScroll: true })
              : undefined}
            onClick={() => onChoose(s)}
          >
            <i>{s === value ? "check" : "speed"}</i>
            <span>{formatSpeed(s)}{s === 1 && " · Normal"}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
