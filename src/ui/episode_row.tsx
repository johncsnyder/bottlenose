import { type Episode, timeLabel } from "../episodes.ts";
import type { Show } from "../shows.ts";
import { ProgressMini } from "./progress_mini.tsx";
import { ShowArt } from "./show_art.tsx";

/**
 * An Inbox row: artwork, show, title and length, with a "more" button that
 * opens the episode's menu. Tapping the row opens the episode in the player.
 */
export function EpisodeRow(
  { episode: e, show, saved, downloadProgress, onOpen, onMore }: {
    episode: Episode;
    show: Show;
    /** The audio is on the device. */
    saved: boolean;
    /** Fraction downloaded, 0..1, while a download is running. */
    downloadProgress?: number;
    /** Opens the episode in the player. */
    onOpen: () => void;
    /** Opens the episode's menu of actions. */
    onMore: () => void;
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
            {saved && (
              <>
                <span aria-hidden="true">·</span>
                <span class="saved" role="img" aria-label="Saved for offline">
                  <i class="fill" aria-hidden="true">check_circle</i>
                </span>
              </>
            )}
            {isDownloading && (
              <>
                <span aria-hidden="true">·</span>
                <span
                  class="saved downloading"
                  role="img"
                  aria-label={`Downloading ${
                    Math.round(downloadProgress * 100)
                  }%`}
                >
                  <i aria-hidden="true">downloading</i>
                  {Math.round(downloadProgress * 100)}%
                </span>
              </>
            )}
          </div>
        </div>
      </a>
      <button
        type="button"
        class="circle transparent episode-more"
        aria-label={`More options for ${e.title}`}
        aria-haspopup="dialog"
        onClick={onMore}
      >
        <i>more_vert</i>
      </button>
    </article>
  );
}
