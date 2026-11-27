import { formatSpeed } from "../episodes.ts";
import {
  FastForwardIcon,
  RewindIcon,
  SkipNextIcon,
  SpeedIcon,
} from "./icons.tsx";
import { PlayButton } from "./play_button.tsx";

/**
 * Now Playing's row of playback controls: speed, skip back 10 seconds,
 * play/pause, skip forward 30 seconds, and next episode.
 */
export function TransportControls(
  {
    playing,
    buffering,
    speed,
    hasNext,
    onCycleSpeed,
    onSkip,
    onTogglePlay,
    onNext,
  }: {
    playing: boolean;
    buffering: boolean;
    /** Playback rate (1, 1.25, …). */
    speed: number;
    /** There is an episode to play after this one. */
    hasNext: boolean;
    /** Moves to the next playback rate. */
    onCycleSpeed: () => void;
    /** Moves by a number of seconds (negative goes back). */
    onSkip: (seconds: number) => void;
    onTogglePlay: () => void;
    onNext: () => void;
  },
) {
  return (
    <div class="np-transport">
      <button
        type="button"
        class="transparent np-ctl np-speed"
        aria-label={`Playback speed ${formatSpeed(speed)}, tap to change`}
        onClick={onCycleSpeed}
      >
        <SpeedIcon />
        <span class="np-ctl-label">{speed.toFixed(2)}</span>
      </button>
      <button
        type="button"
        class="transparent np-ctl np-skip"
        aria-label="Skip back 10 seconds"
        onClick={() => onSkip(-10)}
      >
        <RewindIcon />
        <span class="np-ctl-label" aria-hidden="true">10</span>
      </button>
      <PlayButton
        class="np-play"
        playing={playing}
        buffering={buffering}
        onToggle={onTogglePlay}
      />
      <button
        type="button"
        class="transparent np-ctl np-skip"
        aria-label="Skip forward 30 seconds"
        onClick={() => onSkip(30)}
      >
        <FastForwardIcon />
        <span class="np-ctl-label" aria-hidden="true">30</span>
      </button>
      <button
        type="button"
        class="transparent np-ctl np-next"
        aria-label="Next episode"
        disabled={!hasNext}
        onClick={onNext}
      >
        <SkipNextIcon />
        {/* Empty label keeps the icon level with the others. */}
        <span class="np-ctl-label" aria-hidden="true" />
      </button>
    </div>
  );
}
