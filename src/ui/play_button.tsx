import { PauseIcon, PlayIcon } from "./icons.tsx";

const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");

/**
 * Round play/pause toggle. Stays a circle when pressed (Beer squares pressed
 * buttons), swaps the icon with a short scale-in, and briefly brightens the
 * background on each tap. `class` sets the size (e.g. "large", "np-play").
 * `buffering` pulses the button while playing. `svgIcons` draws the design's
 * custom play/pause glyphs (Now Playing) instead of Material Symbols.
 */
export function PlayButton(
  { class: cls, playing, buffering = false, svgIcons = false, onToggle }: {
    class: string;
    playing: boolean;
    buffering?: boolean;
    svgIcons?: boolean;
    onToggle: () => void;
  },
) {
  return (
    <button
      type="button"
      class={`circle no-wave play-toggle ${cls}${
        playing && buffering ? " buffering" : ""
      }`}
      aria-label={playing ? "Pause" : "Play"}
      aria-busy={playing && buffering}
      onClick={(ev) => {
        // Marks the button so only icon swaps caused by tapping it animate,
        // not the first render (see `[data-tapped]` in styles.css).
        ev.currentTarget.dataset.tapped = "";
        onToggle();
        if (!reduceMotion.matches) {
          ev.currentTarget.animate({ opacity: [0.22, 0] }, {
            duration: 400,
            easing: "ease-out",
            pseudoElement: "::before",
          });
        }
      }}
    >
      {/* Keyed so the new icon remounts and plays its entrance animation. */}
      {svgIcons
        ? (playing
          ? <PauseIcon key="pause" class="swap" />
          : <PlayIcon key="play" class="swap" />)
        : (
          <i key={playing ? "pause" : "play"} class="fill swap">
            {playing ? "pause" : "play_arrow"}
          </i>
        )}
    </button>
  );
}
