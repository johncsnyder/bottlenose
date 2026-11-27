const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");

/**
 * Round play/pause toggle. Stays a circle when pressed (Beer squares pressed
 * buttons), swaps the icon with a short scale-in, and briefly brightens the
 * background on each tap. `class` sets the size: a Beer size
 * ("small", "large"), "plain" (just the icon, with no filled circle, as in the
 * mini player) or "np-play" (sized by `TransportControls`' row).
 * While playing, `buffering` shows that audio is loading: by default the
 * button pulses; with `bufferingStyle="spinner"` its rim turns into a spinner.
 */
export function PlayButton(
  {
    class: cls,
    playing,
    buffering = false,
    bufferingStyle = "pulse",
    onToggle,
  }: {
    class: string;
    playing: boolean;
    buffering?: boolean;
    bufferingStyle?: "pulse" | "spinner";
    onToggle: () => void;
  },
) {
  const busy = !(playing && buffering)
    ? ""
    : bufferingStyle === "spinner"
    ? " buffering-spinner"
    : " buffering";
  return (
    <button
      type="button"
      class={`circle no-wave play-toggle ${cls}${busy}`}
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
      <i key={playing ? "pause" : "play"} class="fill swap">
        {playing ? "pause" : "play_arrow"}
      </i>
    </button>
  );
}
