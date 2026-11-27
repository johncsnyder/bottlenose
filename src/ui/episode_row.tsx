import { type Episode, timeLabel } from "../episodes.ts";
import type { Show } from "../shows.ts";
import { ProgressMini } from "./progress_mini.tsx";
import { ShowArt } from "./show_art.tsx";

/**
 * An Inbox row: artwork, show, title and length, with a download button.
 * Tapping the row opens the episode in the player.
 */
export function EpisodeRow(
  { episode: e, show, saved, downloadProgress, onOpen, onToggleDownload }: {
    episode: Episode;
    show: Show;
    /** The audio is on the device. */
    saved: boolean;
    /** Fraction downloaded, 0..1, while a download is running. */
    downloadProgress?: number;
    /** Opens the episode in the player. */
    onOpen: () => void;
    onToggleDownload: () => void;
  },
) {
  const isDownloading = downloadProgress !== undefined;
  return (
    <article class="episode no-margin">
      <a
        class="episode-main"
        href={`#play-${e.id}`}
        aria-label={`Open in player: ${e.title}`}
        onClick={(ev) => {
          ev.preventDefault();
          onOpen();
        }}
      >
        <ShowArt show={show} class="large" />
        <div class="episode-text">
          <div class="episode-show">{show.name}</div>
          <div class="episode-title">{e.title}</div>
          <div class="episode-meta">
            {e.progress > 0 && <ProgressMini progress={e.progress} />}
            <span>{timeLabel(e)}</span>
            {e.sizeMB > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span>{e.sizeMB} MB</span>
              </>
            )}
            {saved && <span class="saved">· Saved</span>}
            {isDownloading && (
              <span class="saved">
                · Downloading {Math.round(downloadProgress * 100)}%
              </span>
            )}
          </div>
        </div>
      </a>
      <button
        type="button"
        class={saved ? "circle download" : "circle border download"}
        aria-label={`${
          saved ? "Remove download" : isDownloading ? "Downloading" : "Download"
        }: ${e.title}`}
        aria-pressed={saved}
        aria-busy={isDownloading}
        onClick={onToggleDownload}
      >
        <i>{saved ? "check" : isDownloading ? "downloading" : "download"}</i>
      </button>
    </article>
  );
}
