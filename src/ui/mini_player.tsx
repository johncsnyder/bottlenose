import { type Episode, timeLabel } from "../episodes.ts";
import type { Show } from "../shows.ts";
import { PlayButton } from "./play_button.tsx";
import { ShowArt } from "./show_art.tsx";

/**
 * The bar above the bottom navigation for the episode in the player: tap it
 * to open Now Playing, or use its skip-back and play buttons.
 */
export function MiniPlayer(
  { episode: e, show, playing, buffering, onOpen, onSkipBack, onTogglePlay }: {
    episode: Episode;
    show: Show;
    playing: boolean;
    buffering: boolean;
    onOpen: () => void;
    /** Skips back 15 seconds. */
    onSkipBack: () => void;
    onTogglePlay: () => void;
  },
) {
  return (
    <footer class="mini-player">
      <div class="mini-player-row">
        <a
          class="mini-player-info"
          href="#player"
          aria-label={`Open player: ${e.title}`}
          onClick={(ev) => {
            ev.preventDefault();
            onOpen();
          }}
        >
          <ShowArt show={show} class="small" />
          <div class="mini-player-text">
            <div class="mini-player-title">{e.title}</div>
            <div class="mini-player-sub">{show.name} · {timeLabel(e)}</div>
          </div>
        </a>
        <button
          type="button"
          class="circle transparent"
          aria-label="Skip back 15 seconds"
          onClick={onSkipBack}
        >
          <i>replay</i>
        </button>
        <PlayButton
          class="large"
          playing={playing}
          buffering={buffering}
          onToggle={onTogglePlay}
        />
      </div>
      <div class="mini-player-progress">
        <span style={{ width: `${Math.round(e.progress * 100)}%` }} />
      </div>
    </footer>
  );
}
