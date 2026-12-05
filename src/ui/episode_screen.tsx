import {
  type Episode,
  episodeNumberLabel,
  formatFullDate,
  formatMinutes,
  isPlayed,
  notesOf,
  playLabel,
} from "../episodes.ts";
import type { Show } from "../shows.ts";
import { EpisodeMenu } from "./episode_menu.tsx";
import { Notes } from "./notes.tsx";
import { pulse } from "./pulse.ts";
import { ShowArt } from "./show_art.tsx";
import { pulseTappedIcon } from "./pulse.ts";

/**
 * An episode's page: its show, title and details, a play button, a row of
 * actions (download, queue, played, favorite) and the full show notes. The
 * header's "more" button opens the episode's menu of actions over the page.
 */
export function EpisodeScreen(
  {
    episode: e,
    show,
    isNew,
    current,
    playing,
    saved,
    downloadProgress,
    queued,
    favorite,
    inInbox,
    menu = false,
    onBack,
    onShare,
    onOpenShow,
    onPlay,
    onToggleDownload,
    onToggleQueue,
    onQueue,
    onTogglePlayed,
    onToggleFavorite,
    onToggleInbox,
    onOpenMenu,
    onCloseMenu,
  }: {
    episode: Episode;
    show: Show;
    /** Marked new: it came into the Inbox and hasn't been played since. */
    isNew: boolean;
    /** This is the episode loaded in the player. */
    current: boolean;
    /** The player is playing (only matters when `current`). */
    playing: boolean;
    /** The audio is on the device. */
    saved: boolean;
    /** Fraction downloaded, 0..1, while a download is running. */
    downloadProgress?: number;
    /** Lined up to play next. */
    queued: boolean;
    favorite: boolean;
    /**
     * Whether the episode is in the Inbox. Leave unset where the Inbox
     * doesn't apply: the menu's action for it is left out.
     */
    inInbox?: boolean;
    /** The episode's menu of actions is open. */
    menu?: boolean;
    onBack: () => void;
    onShare: () => void;
    onOpenShow: () => void;
    /** Plays the episode, or toggles play/pause when it's the current one. */
    onPlay: () => void;
    onToggleDownload: () => void;
    onToggleQueue: () => void;
    /** Marks the episode played, or unplayed if it already is. */
    onTogglePlayed: () => void;
    onToggleFavorite: () => void;
    /** Queues the episode to play next, or after everything else queued. */
    onQueue: (where: "next" | "last") => void;
    /** Adds the episode to the Inbox, or takes it out. */
    onToggleInbox: () => void;
    onOpenMenu: () => void;
    onCloseMenu: () => void;
  },
) {
  const isPlaying = current && playing;
  const played = isPlayed(e);
  const downloading = downloadProgress !== undefined;
  const number = episodeNumberLabel(e);
  const notes = notesOf(e);
  return (
    <>
      <header class="sub-header" onClick={pulseTappedIcon}>
        <button
          type="button"
          class="circle transparent"
          aria-label={`Back to ${show.name}`}
          onClick={onBack}
        >
          <i>chevron_left</i>
        </button>
        <span class="max" />
        <button
          type="button"
          class="circle transparent"
          aria-label="Share episode"
          onClick={onShare}
        >
          <i>share</i>
        </button>
        <button
          type="button"
          class="circle transparent"
          aria-label="More options"
          aria-haspopup="dialog"
          onClick={onOpenMenu}
        >
          <i>more_vert</i>
        </button>
      </header>

      <main class="episode-detail">
        <div class="ed-head">
          <a
            class="ed-show"
            href={`#show-${encodeURIComponent(show.id)}`}
            onClick={(ev) => {
              ev.preventDefault();
              onOpenShow();
            }}
          >
            <ShowArt show={show} class="ed-art" />
            <span class="ed-show-text">
              <span class="ed-show-name">{show.name}</span>
              {number && <span class="ed-show-sub">{number}</span>}
            </span>
          </a>
          {/* no-margin: Beer would add space above a heading. */}
          <h1 class="no-margin">{e.title}</h1>
          <div class="ed-meta">
            <span>{formatFullDate(e.publishedAt)}</span>
            <span aria-hidden="true">·</span>
            <span>{formatMinutes(e.minutes)}</span>
            {e.sizeMB > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span>{e.sizeMB} MB</span>
              </>
            )}
            {isNew && <span class="ed-new">New</span>}
          </div>
        </div>

        <div class="ed-primary">
          <button
            type="button"
            class="ed-play"
            aria-label={isPlaying ? "Pause episode" : "Play episode"}
            onClick={onPlay}
          >
            <i class="fill">{isPlaying ? "pause" : "play_arrow"}</i>
            <span>
              {isPlaying ? "Pause" : playLabel(e)}
            </span>
          </button>
        </div>

        <div class="ed-actions">
          <Action
            icon={saved
              ? "download_done"
              : downloading
              ? "downloading"
              : "download"}
            label={saved
              ? "Downloaded"
              : downloading
              ? `${Math.round(downloadProgress * 100)}%`
              : "Download"}
            on={saved}
            busy={downloading}
            onClick={onToggleDownload}
          />
          <Action
            icon={queued ? "playlist_add_check" : "playlist_add"}
            label={queued ? "In queue" : "Add to queue"}
            on={queued}
            onClick={onToggleQueue}
          />
          <Action
            icon="done_all"
            label={played ? "Played" : "Mark played"}
            on={played}
            onClick={onTogglePlayed}
          />
          <Action
            icon="star"
            fill={favorite}
            label={favorite ? "Favorited" : "Favorite"}
            on={favorite}
            onClick={onToggleFavorite}
          />
        </div>

        {notes.length > 0 && (
          <section class="ed-notes no-margin" aria-label="Episode notes">
            <Notes blocks={notes} />
          </section>
        )}
      </main>

      {menu && (
        <EpisodeMenu
          episode={e}
          show={show}
          saved={saved}
          downloadProgress={downloadProgress}
          inInbox={inInbox}
          queued={queued}
          played={played}
          favorite={favorite}
          onClose={onCloseMenu}
          onPlay={current ? undefined : onPlay}
          onToggleDownload={onToggleDownload}
          onShare={onShare}
          onToggleInbox={inInbox === undefined ? undefined : onToggleInbox}
          onQueueNext={() => onQueue("next")}
          onQueueLast={() => onQueue("last")}
          onRemoveFromQueue={onToggleQueue}
          onTogglePlayed={onTogglePlayed}
          onToggleFavorite={onToggleFavorite}
          onOpenShow={onOpenShow}
        />
      )}
    </>
  );
}

/** One of the page's toggles: an icon over a label, tinted when on. */
function Action(
  { icon, label, on, fill = false, busy = false, onClick }: {
    icon: string;
    label: string;
    on: boolean;
    /** Draw the icon filled. */
    fill?: boolean;
    busy?: boolean;
    onClick: () => void;
  },
) {
  return (
    <button
      type="button"
      class={on ? "ed-action on" : "ed-action"}
      aria-pressed={on}
      aria-busy={busy}
      onClick={(ev) => {
        pulse(ev.currentTarget.firstElementChild);
        onClick();
      }}
    >
      <i class={fill ? "fill" : undefined}>{icon}</i>
      <span>{label}</span>
    </button>
  );
}
