import {
  type Episode,
  formatMinutes,
  formatPublished,
  isNew,
  isPlayed,
  isStarted,
  timeLabel,
} from "../episodes.ts";
import { ProgressMini } from "./progress_mini.tsx";

/**
 * An episode on a show's page: date, title and summary, with a play pill and
 * download button.
 */
export function EpisodeItem(
  {
    episode: e,
    current,
    playing,
    saved,
    downloading,
    onPlay,
    onToggleDownload,
  }: {
    episode: Episode;
    /** This is the episode loaded in the player. */
    current: boolean;
    /** The player is playing (only matters when `current`). */
    playing: boolean;
    /** The audio is on the device. */
    saved: boolean;
    downloading: boolean;
    /** Plays the episode, or toggles play/pause when it's the current one. */
    onPlay: () => void;
    onToggleDownload: () => void;
  },
) {
  const isPlaying = current && playing;
  const played = isPlayed(e) && !current;
  return (
    <li class={played ? "sd-episode played" : "sd-episode"}>
      <div class="sd-ep-date">
        {formatPublished(e.publishedAt)} · {formatMinutes(e.minutes)}
        {isNew(e) && <span class="sd-new">New</span>}
      </div>
      <div class="sd-ep-title">{e.title}</div>
      {e.blurb && <div class="sd-ep-summary">{e.blurb}</div>}
      <div class="sd-ep-actions">
        <button
          type="button"
          class={current ? "sd-pill current" : "sd-pill"}
          aria-label={`${isPlaying ? "Pause" : "Play"} ${e.title}`}
          onClick={onPlay}
        >
          <i class="fill">{isPlaying ? "pause" : "play_arrow"}</i>
          <span>{isPlaying ? "Playing" : timeLabel(e)}</span>
        </button>
        {isStarted(e) && <ProgressMini progress={e.progress} />}
        <span class="max" />
        <button
          type="button"
          class={saved
            ? "circle sd-download on"
            : "circle transparent sd-download"}
          aria-label={`${saved ? "Remove download" : "Download"}: ${e.title}`}
          aria-pressed={saved}
          aria-busy={downloading}
          onClick={onToggleDownload}
        >
          <i>{saved ? "check" : downloading ? "downloading" : "download"}</i>
        </button>
        <button
          type="button"
          class="circle sd-ep-more"
          aria-label={`More options for ${e.title}`}
        >
          <i>more_vert</i>
        </button>
      </div>
    </li>
  );
}
