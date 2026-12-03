import { type Episode, timeLabel } from "../episodes.ts";
import { ProgressMini } from "./progress_mini.tsx";
import { pulseTappedIcon } from "./pulse.ts";

/**
 * The bar of actions under an episode in a list (a show's page, the Inbox):
 * the play button with how far in the episode is and the time left, and at
 * the end the Inbox, queue, download, archive and "more" buttons. The Inbox
 * and archive buttons are left out where they don't apply.
 */
export function EpisodeActions(
  {
    episode: e,
    current,
    playing,
    saved,
    downloading,
    downloadProgress,
    inInbox,
    queued,
    archived,
    disabled = false,
    onPlay,
    onToggleDownload,
    onToggleInbox,
    onToggleQueue,
    onToggleArchive,
    onMore,
  }: {
    episode: Episode;
    /** This is the episode loaded in the player. */
    current: boolean;
    /** The player is playing (only matters when `current`). */
    playing: boolean;
    /** The audio is on the device. */
    saved: boolean;
    /** Being downloaded, or waiting its turn to be. */
    downloading: boolean;
    /** Fraction downloaded, 0..1, to show beside the time while it runs. */
    downloadProgress?: number;
    /**
     * Whether the episode is in the Inbox. Leave unset where the button
     * doesn't apply: it's left out.
     */
    inInbox?: boolean;
    /** The episode is in the queue. */
    queued: boolean;
    /**
     * Whether the episode is archived. Leave unset where the button doesn't
     * apply: it's left out.
     */
    archived?: boolean;
    /** The buttons are greyed out and don't respond. */
    disabled?: boolean;
    /** Plays the episode, or toggles play/pause when it's the current one. */
    onPlay: () => void;
    onToggleDownload: () => void;
    /** Adds the episode to the Inbox, or takes it out. */
    onToggleInbox?: () => void;
    /** Adds the episode to the queue, or takes it out. */
    onToggleQueue: () => void;
    /** Archives the episode, or takes it out of the archive. */
    onToggleArchive?: () => void;
    /** Opens the episode's menu of actions. */
    onMore: () => void;
  },
) {
  const isPlaying = current && playing;
  return (
    <div
      class={disabled ? "sd-ep-actions disabled" : "sd-ep-actions"}
      // Every icon but play's pulses when tapped.
      onClick={(ev) => {
        if (!(ev.target as Element).closest(".sd-play")) pulseTappedIcon(ev);
      }}
    >
      <button
        type="button"
        disabled={disabled}
        class={current ? "circle sd-play current" : "circle sd-play"}
        aria-label={`${isPlaying ? "Pause" : "Play"} ${e.title}`}
        onClick={onPlay}
      >
        <i class="fill">{isPlaying ? "pause" : "play_arrow"}</i>
      </button>
      <div class="episode-meta">
        {e.progress > 0 && <ProgressMini progress={e.progress} />}
        <span>{timeLabel(e)}</span>
        {downloading && downloadProgress !== undefined && (
          <>
            <span aria-hidden="true">·</span>
            <span
              class="saved downloading"
              role="img"
              aria-label={`Downloading ${Math.round(downloadProgress * 100)}%`}
            >
              {Math.round(downloadProgress * 100)}%
            </span>
          </>
        )}
      </div>
      {inInbox !== undefined && (
        <button
          type="button"
          disabled={disabled}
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
        disabled={disabled}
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
        disabled={disabled}
        class={saved
          ? "circle sd-download on"
          : "circle transparent sd-download"}
        aria-label={`${
          saved
            ? "Remove download"
            : downloading
            ? "Cancel download"
            : "Download"
        }: ${e.title}`}
        aria-pressed={saved}
        aria-busy={downloading}
        onClick={onToggleDownload}
      >
        <i>{saved ? "check" : downloading ? "downloading" : "download"}</i>
      </button>
      {archived !== undefined && (
        <button
          type="button"
          disabled={disabled}
          class={archived
            ? "circle transparent sd-archive on"
            : "circle transparent sd-archive"}
          aria-label={`${archived ? "Unarchive" : "Archive"}: ${e.title}`}
          aria-pressed={archived}
          onClick={onToggleArchive}
        >
          <i>{archived ? "unarchive" : "archive"}</i>
        </button>
      )}
      <button
        type="button"
        disabled={disabled}
        class="circle sd-ep-more"
        aria-label={`More options for ${e.title}`}
        aria-haspopup="dialog"
        onClick={onMore}
      >
        <i>more_vert</i>
      </button>
    </div>
  );
}
