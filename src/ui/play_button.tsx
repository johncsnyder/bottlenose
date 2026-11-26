import { useRef } from "preact/hooks";
import { PauseIcon, PlayIcon } from "./icons.tsx";

const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");

/**
 * Round play/pause toggle. Stays a circle when pressed (Beer squares pressed
 * buttons), swaps the icon with a short scale-in, and briefly brightens the
 * background on each tap. `class` sets the size (e.g. "large", "np-play").
 * `buffering` pulses the button while playing. `svgIcons` draws the
 * design's custom play/pause glyphs (Now Playing) instead of Material Symbols.
 */
export function PlayButton(
  {
    class: cls,
    playing: isPlaying,
    buffering = false,
    svgIcons = false,
    onToggle,
  }: {
    class: string;
    playing: boolean;
    buffering?: boolean;
    svgIcons?: boolean;
    onToggle: () => void;
  },
) {
  // Only animate icon swaps caused by tapping this button, not first render.
  const tapped = useRef(false);
  return (
    <button
      type="button"
      class={`circle no-wave play-toggle ${cls}${
        isPlaying && buffering ? " buffering" : ""
      }`}
      aria-label={isPlaying ? "Pause" : "Play"}
      aria-busy={isPlaying && buffering}
      onClick={(ev) => {
        tapped.current = true;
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
        ? (isPlaying
          ? <PauseIcon key="pause" class={tapped.current ? "swap" : ""} />
          : <PlayIcon key="play" class={tapped.current ? "swap" : ""} />)
        : (
          <i
            key={isPlaying ? "pause" : "play"}
            class={tapped.current ? "fill swap" : "fill"}
          >
            {isPlaying ? "pause" : "play_arrow"}
          </i>
        )}
    </button>
  );
}
