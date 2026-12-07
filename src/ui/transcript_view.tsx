import { Component } from "preact";

/** A paragraph of the transcript, as it's shown. */
export interface TranscriptLine {
  speaker?: string;
  /** When it begins, as the player counts time: "12:04". */
  at: string;
  /** The index of its first word among all the transcript's words. */
  first: number;
  words: readonly string[];
  /** What comes before it in the audio, if something does: "Ad break · 1:16". */
  breakBefore?: string;
}

/** A user who has scrolled is left to read for this long (ms). */
const LEFT_ALONE_MS = 4000;
/** When each transcript was last scrolled by hand. */
const touched = new WeakMap<Element, number>();
/** The word each transcript last marked: nothing is done until it changes. */
const marked = new WeakMap<Element, number>();

/**
 * Lights the word being said, and dims what came before it: on the
 * elements themselves, since the words (thousands of them) aren't drawn
 * again as playback moves. Brings the word into view, unless the user is
 * reading elsewhere.
 */
function mark(box: HTMLElement, current: number): void {
  const before = marked.get(box);
  if (before === current) return;
  marked.set(box, current);
  box.querySelector(".now")?.classList.remove("now");
  const word = box.querySelector<HTMLElement>(`span[data-i="${current}"]`);
  word?.classList.add("now");
  for (const p of box.querySelectorAll<HTMLElement>("p[data-first]")) {
    const first = Number(p.dataset.first);
    const last = first + Number(p.dataset.count) - 1;
    p.classList.toggle("said", last < current);
    p.classList.toggle("current", first <= current && current <= last);
  }
  if (!word) return;
  if (Date.now() - (touched.get(box) ?? 0) < LEFT_ALONE_MS) return;
  // A third of the way down: what's coming has the room. (Measured on the
  // screen: the word's own offset is from its paragraph, not the box.)
  const top = word.getBoundingClientRect().top -
    box.getBoundingClientRect().top + box.scrollTop - box.clientHeight / 3;
  // Straight there when it's opened, or put somewhere far off.
  const far = before === undefined ||
    Math.abs(top - box.scrollTop) > 2 * box.clientHeight;
  box.scrollTo({ top, behavior: far ? "auto" : "smooth" });
}

/**
 * The transcript's words. Drawn once for a transcript, not on every tick
 * of playback: what changes with playback is marked on them (`mark`).
 */
class TranscriptText extends Component<{ lines: readonly TranscriptLine[] }> {
  override shouldComponentUpdate(next: { lines: readonly TranscriptLine[] }) {
    return next.lines !== this.props.lines;
  }
  render() {
    return this.props.lines.map((line) => (
      <div key={line.first} class="transcript-line">
        {line.breakBefore && (
          <div class="transcript-break">
            <span>{line.breakBefore}</span>
          </div>
        )}
        {/* Plays from where the paragraph begins. */}
        <button type="button" class="transcript-who" data-i={line.first}>
          {line.speaker && <span>{line.speaker}</span>}
          <time>{line.at}</time>
        </button>
        <p data-first={line.first} data-count={line.words.length}>
          {line.words.map((w, k) => [
            <span key={k} data-i={line.first + k}>{w}</span>,
            " ",
          ])}
        </p>
      </div>
    ));
  }
}

/**
 * An episode's transcript, in Now Playing: what's said, by paragraph, with
 * who says it and when. What has been said is dim and the word being said
 * is lit, kept in view as playback goes. Tapping a word (or a paragraph's
 * heading) plays from it.
 *
 * `note` is said above it when the transcript may be out of step with the
 * audio. While it loads, or if it can't be, that is said in its place.
 */
export function TranscriptView(
  { state, lines, current, note, onSeek }: {
    state: "loading" | "error" | "ready";
    lines: readonly TranscriptLine[];
    /** The index of the word being said; -1 before the first. */
    current: number;
    note?: string;
    /** Plays from a word, given its index. */
    onSeek: (index: number) => void;
  },
) {
  if (state !== "ready") {
    return (
      <div class="np-transcript">
        <p class="transcript-status" role="status">
          {state === "loading"
            ? "Loading the transcript…"
            : "The transcript couldn’t be loaded."}
        </p>
      </div>
    );
  }
  const leftAlone = (ev: Event) =>
    touched.set(ev.currentTarget as Element, Date.now());
  return (
    <div
      class="np-transcript"
      aria-label="Transcript"
      // Marked whenever playback has moved on (it's drawn again then).
      ref={(box) => {
        if (box) mark(box, current);
      }}
      onPointerDown={leftAlone}
      onWheel={leftAlone}
      onTouchMove={leftAlone}
      onClick={(ev) => {
        const at = (ev.target as Element).closest<HTMLElement>("[data-i]");
        if (!at) return;
        // Chosen: followed again from there.
        touched.delete(ev.currentTarget);
        onSeek(Number(at.dataset.i));
      }}
    >
      {note && <p class="transcript-note" role="status">{note}</p>}
      <TranscriptText lines={lines} />
    </div>
  );
}
