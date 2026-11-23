import {
  type Episode,
  formatClock,
  formatDate,
  formatSpeed,
} from "./episodes.ts";
import {
  closePlayer,
  cycleSpeed,
  duration,
  nowPlaying,
  playing,
  playNext,
  position,
  seek,
  skip,
  speed,
  togglePlay,
  upNext,
} from "./player.ts";
import { favorites, tab } from "./state.ts";

/** Full-screen Now Playing view, shown over the app while `playerOpen`. */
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
          <i>bedtime</i>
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
        <HeroArt episode={e} />

        <div class="np-meta">
          <div class="np-sub">{e.show} · {formatDate(e.publishedAt)}</div>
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
            class="transparent np-speed"
            aria-label={`Playback speed ${speedText}, tap to change`}
            onClick={cycleSpeed}
          >
            {speedText}
          </button>
          <button
            type="button"
            class="circle transparent np-skip"
            aria-label="Skip back 10 seconds"
            onClick={() => skip(-10)}
          >
            <i>replay_10</i>
          </button>
          <button
            type="button"
            class="circle np-play"
            aria-label={playing.value ? "Pause" : "Play"}
            onClick={togglePlay}
          >
            <i class="fill">{playing.value ? "pause" : "play_arrow"}</i>
          </button>
          <button
            type="button"
            class="circle transparent np-skip"
            aria-label="Skip forward 30 seconds"
            onClick={() => skip(30)}
          >
            <i>forward_30</i>
          </button>
          <button
            type="button"
            class="circle transparent"
            aria-label="Next episode"
            disabled={!upNext.value}
            onClick={playNext}
          >
            <i class="fill">skip_next</i>
          </button>
        </div>
      </div>

      <UpNext />
    </div>
  );
}

/** Large cover: monogram and show name over concentric rings. */
function HeroArt({ episode: e }: { episode: Episode }) {
  return (
    <div
      class="np-art"
      role="img"
      aria-label={`${e.show} cover art`}
      style={{ background: e.art.bg, color: e.art.fg }}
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
      <span class="np-art-mono">{e.art.mono}</span>
      <span class="np-art-show">{e.show}</span>
    </div>
  );
}

function UpNext() {
  const next = upNext.value;
  if (!next) return null;
  return (
    <div class="np-up-next">
      <div
        class="artwork up-next"
        aria-hidden="true"
        style={{ background: next.art.bg, color: next.art.fg }}
      >
        {next.art.mono}
      </div>
      <div class="np-up-next-text">
        <div class="np-up-next-label">Up next</div>
        <div class="np-up-next-title">{next.title}</div>
      </div>
      <button
        type="button"
        class="circle transparent"
        aria-label="Open queue"
        onClick={() => {
          closePlayer();
          tab.value = "queue";
        }}
      >
        <i>queue_music</i>
      </button>
    </div>
  );
}
