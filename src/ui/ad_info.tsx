import { sheetSwipe } from "./sheet_swipe.ts";

/** One ad found in an episode, as the sheet lists it. */
export interface AdInfoLine {
  /** When it plays: "23:26 – 23:44". */
  when: string;
  /** How long it is: "17 s", "1 min 16 s". */
  length: string;
  /** How it was found: by its joins, or by being a known ad. */
  how: "joins" | "known-start" | "known-inside";
}

const HOW: Record<AdInfoLine["how"], { label: string; detail: string }> = {
  joins: {
    label: "Splice",
    detail: "A separate piece of audio, spliced into the file.",
  },
  "known-start": {
    label: "Fingerprint",
    detail:
      "A known ad that leads straight into the show, with no splice after it.",
  },
  "known-inside": {
    label: "Fingerprint",
    detail: "A known ad that follows the show, with no splice before it.",
  },
};

/**
 * What ads were found in an episode's download, as a sheet that slides up
 * over Now Playing: each ad, when it plays, and how it was found. Ads that
 * play back to back (one break, passed over as one) are bracketed together.
 * When there is nothing to list, `note` says why. Tapping outside the sheet,
 * swiping it down, or pressing Escape, closes it.
 */
export function AdInfo(
  { summary, breaks, note, known, onClose }: {
    /** Under the title: how many ads, and how long in all. */
    summary: string;
    /** The ads, break by break: those of a break play back to back. */
    breaks: readonly (readonly AdInfoLine[])[];
    /** Said in place of the list (not downloaded, still looking, none). */
    note?: string;
    /** How many ads were known when the file was looked through. */
    known?: number;
    onClose: () => void;
  },
) {
  return (
    <div class="sheet-scrim" onClick={onClose}>
      <div
        class="sheet"
        role="dialog"
        aria-modal="true"
        aria-label="Ad info"
        // Clicks inside the sheet aren't clicks on the scrim behind it.
        onClick={(ev) => ev.stopPropagation()}
        onKeyDown={(ev) => ev.key === "Escape" && onClose()}
        {...sheetSwipe(onClose)}
      >
        <div class="sheet-head">
          <div class="sheet-head-text">
            <div class="sheet-title">Ads in this episode</div>
            <div class="sheet-sub">{summary}</div>
          </div>
        </div>
        {note
          ? <p class="ad-info-note">{note}</p>
          : (
            <ol class="ad-info" aria-label="Ads found, by break">
              {breaks.map((lines) => (
                <li
                  key={lines[0]?.when}
                  class={lines.length > 1
                    ? "ad-info-break several"
                    : "ad-info-break"}
                >
                  <ol aria-label={lines.length > 1 ? "One break" : undefined}>
                    {lines.map((line) => (
                      <li key={line.when} class={`ad-info-${line.how}`}>
                        <div class="ad-info-when">
                          <span>{line.when}</span>
                          <span class="ad-info-length">{line.length}</span>
                          <span class="ad-info-how">
                            {HOW[line.how].label}
                          </span>
                        </div>
                        <div class="ad-info-detail">
                          {HOW[line.how].detail}
                        </div>
                      </li>
                    ))}
                  </ol>
                </li>
              ))}
            </ol>
          )}
        {known !== undefined && (
          <p class="ad-info-known">
            Looked through with {known} {known === 1 ? "ad" : "ads"} known.
          </p>
        )}
        <button
          type="button"
          class="sheet-action"
          // Focus starts on it; without scrolling (the sheet is still sliding
          // in) and only once.
          ref={(b) => {
            if (b && !b.closest(".sheet")?.contains(document.activeElement)) {
              b.focus({ preventScroll: true });
            }
          }}
          onClick={onClose}
        >
          <i>close</i>
          <span>Close</span>
        </button>
      </div>
    </div>
  );
}
