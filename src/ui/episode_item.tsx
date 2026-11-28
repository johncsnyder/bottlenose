import {
  type Episode,
  formatPublished,
  isPlayed,
  timeLabel,
} from "../episodes.ts";
import { ProgressMini } from "./progress_mini.tsx";
import { pulseTappedIcon } from "./pulse.ts";

/**
 * An episode on a show's page: date and size, title and summary, which open
 * the episode's own page. Below them, the play button with how far in the
 * episode is and the time left (as on an Inbox row), and at the end the
 * Inbox, queue, download and "more" buttons.
 */
export function EpisodeItem(
  {
    episode: e,
    isNew,
    current,
    playing,
    saved,
    downloading,
    inInbox,
    queued,
    onOpen,
    onPlay,
    onToggleDownload,
    onToggleInbox,
    onToggleQueue,
    onMore,
  }: {
    episode: Episode;
    /** Marked new: it came into the Inbox and hasn't been played since. */
    isNew: boolean;
    /** This is the episode loaded in the player. */
    current: boolean;
    /** The player is playing (only matters when `current`). */
    playing: boolean;
    /** The audio is on the device. */
    saved: boolean;
    downloading: boolean;
    /**
     * Whether the episode is in the Inbox. Leave unset when it can't be put
     * there (the show isn't subscribed to): the button is left out.
     */
    inInbox?: boolean;
    /** The episode is in the queue. */
    queued: boolean;
    /** Opens the episode's page. */
    onOpen: () => void;
    /** Plays the episode, or toggles play/pause when it's the current one. */
    onPlay: () => void;
    onToggleDownload: () => void;
    /** Adds the episode to the Inbox, or takes it out. */
    onToggleInbox: () => void;
    /** Adds the episode to the queue, or takes it out. */
    onToggleQueue: () => void;
    /** Opens the episode's menu of actions. */
    onMore: () => void;
  },
) {
  const isPlaying = current && playing;
  const played = isPlayed(e) && !current;
  return (
    <li class={played ? "sd-episode played" : "sd-episode"}>
      <a
        class="sd-ep-link"
        href={`#episode-${encodeURIComponent(e.id)}`}
        onClick={(ev) => {
          ev.preventDefault();
          onOpen();
        }}
      >
        <div class="sd-ep-date">
          {formatPublished(e.publishedAt)}
          {e.sizeMB > 0 && ` · ${e.sizeMB} MB`}
          {isNew && <span class="sd-new">New</span>}
        </div>
        <div class="sd-ep-title">{e.title}</div>
        {e.blurb && <div class="sd-ep-summary">{e.blurb}</div>}
      </a>
      <div
        class="sd-ep-actions"
        // The Inbox, queue, download and "more" icons pulse when tapped.
        onClick={(ev) => {
          if (!(ev.target as Element).closest(".sd-play")) pulseTappedIcon(ev);
        }}
      >
        <button
          type="button"
          class={current ? "circle sd-play current" : "circle sd-play"}
          aria-label={`${isPlaying ? "Pause" : "Play"} ${e.title}`}
          onClick={onPlay}
        >
          <i class="fill">{isPlaying ? "pause" : "play_arrow"}</i>
        </button>
        <div class="episode-meta">
          {e.progress > 0 && <ProgressMini progress={e.progress} />}
          <span>{timeLabel(e)}</span>
        </div>
        {inInbox !== undefined && (
          <button
            type="button"
            class={inInbox
              ? "circle transparent sd-inbox on"
              : "circle transparent sd-inbox"}
            aria-label={`${
              inInbox ? "Remove from Inbox" : "Add to Inbox"
            }: ${e.title}`}
            aria-pressed={inInbox}
            onClick={onToggleInbox}
          >
            <i class={inInbox ? "fill" : undefined}>
              {inInbox ? "inbox" : "move_to_inbox"}
            </i>
          </button>
        )}
        <button
          type="button"
          class={queued
            ? "circle transparent sd-queue on"
            : "circle transparent sd-queue"}
          aria-label={`${
            queued ? "Remove from queue" : "Add to queue"
          }: ${e.title}`}
          aria-pressed={queued}
          onClick={onToggleQueue}
        >
          <i>{queued ? "playlist_add_check" : "playlist_add"}</i>
        </button>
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
          aria-haspopup="dialog"
          onClick={onMore}
        >
          <i>more_vert</i>
        </button>
      </div>
    </li>
  );
}

/**
 * A pulsing placeholder in the shape of an `EpisodeItem`, shown while a
 * show's episodes load. The shapes themselves are hidden from screen readers.
 */
export function EpisodeItemSkeleton() {
  return (
    <li class="sd-episode sd-episode-skeleton" aria-hidden="true">
      <span class="skeleton-line short" />
      <span class="skeleton-line medium" />
      <span class="skeleton-line long" />
      <span class="skeleton-line long" />
      <div class="sd-ep-actions">
        <span class="skeleton-dot" />
        <span class="skeleton-line short" />
      </div>
    </li>
  );
}
