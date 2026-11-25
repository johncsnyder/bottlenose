import {
  type Episode,
  formatClock,
  formatDate,
  formatSpeed,
} from "./episodes.ts";
import { backThen } from "./nav.ts";
import { openShow } from "./show_detail.tsx";
import {
  closePlayer,
  cycleSpeed,
  downloaded,
  duration,
  nowPlaying,
  playNext,
  position,
  seek,
  skip,
  speed,
  upNext,
} from "./player.ts";
import {
  FastForwardIcon,
  RewindIcon,
  SkipNextIcon,
  SleepIcon,
  SpeedIcon,
} from "./icons.tsx";
import { PlayButton } from "./play_button.tsx";
import { favorites, showOf } from "./state.ts";

/** Now Playing view: replaces the current screen (above the nav) while `playerOpen`. */
export function NowPlaying() {
  const e = nowPlaying.value;
  if (!e) return null;
  const isFav = favorites.ids.value.has(e.id);
  const speedText = formatSpeed(speed.value);

  return (
    <div class="now-playing" role="dialog" aria-label="Now playing">
      <div class="np-top">
        <button
          type="button"
          class="circle transparent"
          aria-label="Close player"
          onClick={closePlayer}
        >
          <i>keyboard_arrow_down</i>
        </button>
        <span class="max" />
        <button
          type="button"
          class={`circle transparent${isFav ? " favorite" : ""}`}
          aria-label={isFav ? "Remove from favorites" : "Add to favorites"}
          aria-pressed={isFav}
          onClick={() => favorites.toggle(e.id)}
        >
          <i class={isFav ? "fill" : undefined}>star</i>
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
          <HeroArt episode={e} />
        </div>

        <div class="np-meta">
          <div class="np-sub">
            <a
              href="#show"
              class="np-show-link"
              onClick={(ev) => {
                ev.preventDefault();
                // Close the player, then open the page beneath it.
                const show = showOf(e);
                backThen(() => openShow(show));
              }}
            >
              {showOf(e).name}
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
          {downloaded.value !== undefined && (
            <div
              class="np-downloaded"
              role="img"
              aria-label={`${Math.round(downloaded.value * 100)}% downloaded`}
            >
              <span style={{ width: `${downloaded.value * 100}%` }} />
            </div>
          )}
          <input
            type="range"
            aria-label="Playback position"
            min={0}
            max={duration.value}
            step={1}
            value={Math.round(position.value)}
            onInput={(ev) => seek(Number(ev.currentTarget.value))}
          />
          <div class="np-times">
            <span>{formatClock(position.value)}</span>
            <span>−{formatClock(duration.value - position.value)}</span>
          </div>
        </div>

        <div class="np-transport">
          <button
            type="button"
            class="transparent np-ctl np-speed"
            aria-label={`Playback speed ${speedText}, tap to change`}
            onClick={cycleSpeed}
          >
            <SpeedIcon />
            <span class="np-ctl-label">{speed.value.toFixed(2)}</span>
          </button>
          <button
            type="button"
            class="transparent np-ctl np-skip"
            aria-label="Skip back 10 seconds"
            onClick={() => skip(-10)}
          >
            <RewindIcon />
            <span class="np-ctl-label" aria-hidden="true">10</span>
          </button>
          <PlayButton class="np-play" svgIcons />
          <button
            type="button"
            class="transparent np-ctl np-skip"
            aria-label="Skip forward 30 seconds"
            onClick={() => skip(30)}
          >
            <FastForwardIcon />
            <span class="np-ctl-label" aria-hidden="true">30</span>
          </button>
          <button
            type="button"
            class="transparent np-ctl np-next"
            aria-label="Next episode"
            disabled={!upNext.value}
            onClick={playNext}
          >
            <SkipNextIcon />
            {/* Empty label keeps the icon level with the others. */}
            <span class="np-ctl-label" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}

/** Large cover: monogram and show name over concentric rings. */
function HeroArt({ episode: e }: { episode: Episode }) {
  const show = showOf(e);
  return (
    <div
      class="np-art"
      role="img"
      aria-label={`${show.name} cover art`}
      style={{ background: show.art.bg, color: show.art.fg }}
    >
      <svg aria-hidden="true" viewBox="0 0 300 300" fill="none">
        {[60, 95, 130, 165].map((r) => (
          <circle
            key={r}
            cx="150"
            cy="150"
            r={r}
            fill="none"
            stroke="currentColor"
            stroke-width="2"
          />
        ))}
      </svg>
      <span class="np-art-mono">{show.art.mono}</span>
      <span class="np-art-show">{show.name}</span>
    </div>
  );
}
