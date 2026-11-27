import { type Episode, formatClock, formatDate } from "../episodes.ts";
import type { Show } from "../shows.ts";
import { HeroArt } from "./hero_art.tsx";
import { SleepIcon } from "./icons.tsx";
import { TransportControls } from "./transport_controls.tsx";

/** Now Playing: the full-screen player, shown in place of the current screen. */
export function NowPlayingScreen(
  {
    episode: e,
    show,
    favorite,
    playing,
    buffering,
    speed,
    position,
    duration,
    downloaded,
    hasNext,
    onClose,
    onToggleFavorite,
    onOpenShow,
    onSeek,
    onSkip,
    onCycleSpeed,
    onTogglePlay,
    onNext,
  }: {
    episode: Episode;
    show: Show;
    favorite: boolean;
    playing: boolean;
    buffering: boolean;
    /** Playback rate (1, 1.25, …). */
    speed: number;
    /** Seconds played. */
    position: number;
    /** Episode length in seconds. */
    duration: number;
    /** Fraction of the audio downloaded so far, 0..1; unset hides the bar. */
    downloaded?: number;
    /** There is an episode to play after this one. */
    hasNext: boolean;
    onClose: () => void;
    onToggleFavorite: () => void;
    onOpenShow: () => void;
    /** Moves to a position in seconds. */
    onSeek: (seconds: number) => void;
    /** Moves by a number of seconds (negative goes back). */
    onSkip: (seconds: number) => void;
    onCycleSpeed: () => void;
    onTogglePlay: () => void;
    onNext: () => void;
  },
) {
  return (
    <div class="now-playing" role="dialog" aria-label="Now playing">
      <div class="np-top">
        <button
          type="button"
          class="circle transparent"
          aria-label="Close player"
          onClick={onClose}
        >
          <i>keyboard_arrow_down</i>
        </button>
        <span class="max" />
        <button
          type="button"
          class={`circle transparent${favorite ? " favorite" : ""}`}
          aria-label={favorite ? "Remove from favorites" : "Add to favorites"}
          aria-pressed={favorite}
          onClick={onToggleFavorite}
        >
          <i class={favorite ? "fill" : undefined}>star</i>
        </button>
        <button
          type="button"
          class="circle transparent"
          aria-label="Sleep timer"
        >
          <SleepIcon />
        </button>
        <button
          type="button"
          class="circle transparent"
          aria-label="Cast to device"
        >
          <i>cast</i>
        </button>
        <button
          type="button"
          class="circle transparent"
          aria-label="Share episode"
        >
          <i>share</i>
        </button>
        <button
          type="button"
          class="circle transparent"
          aria-label="More options"
        >
          <i>more_vert</i>
        </button>
      </div>

      <div class="np-body">
        {/* Takes the leftover height; the art scales to fit it. */}
        <div class="np-art-slot">
          <HeroArt show={show} />
        </div>

        <div class="np-meta">
          <div class="np-sub">
            <a
              href="#show"
              class="np-show-link"
              onClick={(ev) => {
                ev.preventDefault();
                onOpenShow();
              }}
            >
              {show.name}
            </a>{" "}
            · {formatDate(e.publishedAt)}
          </div>
          <h1 class="no-margin">{e.title}</h1>
        </div>

        <div class="np-actions">
          <button type="button" class="border">
            <i>info</i>
            <span>Show notes</span>
          </button>
          <button type="button" class="border">
            <i>list</i>
            <span>Chapters</span>
          </button>
        </div>

        <div class="np-scrubber">
          {downloaded !== undefined && (
            <div
              class="np-downloaded"
              role="img"
              aria-label={`${Math.round(downloaded * 100)}% downloaded`}
            >
              <span style={{ width: `${downloaded * 100}%` }} />
            </div>
          )}
          <input
            type="range"
            aria-label="Playback position"
            min={0}
            max={duration}
            step={1}
            value={Math.round(position)}
            onInput={(ev) => onSeek(Number(ev.currentTarget.value))}
          />
          <div class="np-times">
            <span>{formatClock(position)}</span>
            <span>−{formatClock(duration - position)}</span>
          </div>
        </div>

        <TransportControls
          playing={playing}
          buffering={buffering}
          speed={speed}
          hasNext={hasNext}
          onCycleSpeed={onCycleSpeed}
          onSkip={onSkip}
          onTogglePlay={onTogglePlay}
          onNext={onNext}
        />
      </div>
    </div>
  );
}
