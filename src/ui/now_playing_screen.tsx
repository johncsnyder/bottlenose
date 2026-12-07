import { type Episode, formatClock, formatDate } from "../episodes.ts";
import type { Show } from "../shows.ts";
import { DownloadMark } from "./download_mark.tsx";
import { HeroArt } from "./hero_art.tsx";
import { ShowArt } from "./show_art.tsx";
import { type TranscriptLine, TranscriptView } from "./transcript_view.tsx";
import { SleepIcon } from "./icons.tsx";
import { TransportControls } from "./transport_controls.tsx";
import { pulseTappedIcon } from "./pulse.ts";

/**
 * How far along the scrubber's track a fraction (0..1) is, as a CSS length.
 * The thumb's center travels between half a thumb in from each end, so fills
 * use the same span to meet it; a full fraction reaches the end of the track.
 */
function alongTrack(fraction: number): string {
  if (fraction >= 1) return "100%";
  const f = Math.max(0, fraction);
  return `calc(${f} * (100% - var(--_thumb)) + var(--_thumb) / 2)`;
}

/**
 * The ads' red on the scrubber's track, as a background: clear but for a
 * red stretch from each ad's start to its end (fractions of the episode).
 */
function adsOnTrack(ads: readonly { start: number; end: number }[]): string {
  const stops = ads.flatMap((ad) => {
    // One at the very start begins at the track's own start.
    const from = ad.start <= 0 ? "0%" : alongTrack(ad.start);
    const to = alongTrack(ad.end);
    return [
      `transparent ${from}`,
      `var(--ad) ${from} ${to}`,
      `transparent ${to}`,
    ];
  });
  return `linear-gradient(to right, ${stops.join(", ")})`;
}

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
    sleep,
    onOpenSleep,
    onShare,
    onOpenMenu,
    transcript,
    downloaded,
    saved = false,
    downloadProgress,
    downloadPending = false,
    ads,
    hasNext,
    onClose,
    onToggleFavorite,
    onOpenShow,
    onOpenEpisode,
    onScrub,
    onScrubEnd,
    onSkip,
    onOpenSpeed,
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
    /**
     * What the sleep timer is set to, to show beside its button: the time
     * left ("14:32") or "End" (of the episode). Unset when it's off.
     */
    sleep?: string;
    /** Opens the sleep timer's menu. */
    onOpenSleep: () => void;
    /** Shares the episode. */
    onShare: () => void;
    /** Opens the episode's menu of actions. */
    onOpenMenu: () => void;
    /**
     * The episode's transcript, if it has one: a button in the header shows
     * it in the artwork's place (`open`), with the episode named small
     * above it. Leave unset for an episode without one: no button.
     */
    transcript?: {
      open: boolean;
      onToggle: () => void;
      /** Being fetched, or couldn't be, or there to show. */
      state: "loading" | "error" | "ready";
      lines: readonly TranscriptLine[];
      /** The index of the word being said; -1 before the first. */
      current: number;
      /** Said above it when it may be out of step with the audio. */
      note?: string;
      /** Plays from a word, given its index. */
      onSeek: (index: number) => void;
    };
    /**
     * Fraction of the audio downloaded so far, 0..1, shown as a faint fill
     * on the scrubber; unset when there is no download to show.
     */
    downloaded?: number;
    /**
     * The episode's audio is on the device: a tick after the show and date.
     * While it downloads (`downloadProgress`, 0..1) or waits its turn to
     * (`downloadPending`), how far it has got is there instead.
     */
    saved?: boolean;
    downloadProgress?: number;
    downloadPending?: boolean;
    /**
     * Where ads were found in the episode's downloaded file, each from
     * `start` to `end` as fractions (0..1) of its length: red stretches of
     * the scrubber.
     */
    ads?: readonly { start: number; end: number }[];
    /** There is an episode to play after this one. */
    hasNext: boolean;
    onClose: () => void;
    onToggleFavorite: () => void;
    /** Opens the show's page (from the artwork or the show's name). */
    onOpenShow: () => void;
    /** Opens the episode's page (from its title). */
    onOpenEpisode: () => void;
    /** The scrubber is being dragged to a position, in seconds. */
    onScrub: (seconds: number) => void;
    /** The user let go of the scrubber, at the last `onScrub` position. */
    onScrubEnd: () => void;
    /** Moves by a number of seconds (negative goes back). */
    onSkip: (seconds: number) => void;
    /** Opens the menu of playback speeds. */
    onOpenSpeed: () => void;
    onTogglePlay: () => void;
    onNext: () => void;
  },
) {
  return (
    <div class="now-playing" role="dialog" aria-label="Now playing">
      <div class="np-top" onClick={pulseTappedIcon}>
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
          class={sleep ? "np-sleep on" : "circle transparent"}
          aria-label={sleep ? `Sleep timer: ${sleep}` : "Sleep timer"}
          aria-haspopup="dialog"
          onClick={onOpenSleep}
        >
          <SleepIcon />
          {sleep && <span aria-hidden="true">{sleep}</span>}
        </button>
        <button
          type="button"
          class="circle transparent"
          aria-label="Cast to device"
          // Not built yet.
          disabled
        >
          <i>cast</i>
        </button>
        {transcript && (
          <button
            type="button"
            class={transcript.open
              ? "circle transparent np-transcript-on"
              : "circle transparent"}
            aria-label={transcript.open ? "Hide transcript" : "Show transcript"}
            aria-pressed={transcript.open}
            onClick={transcript.onToggle}
          >
            <i>subtitles</i>
          </button>
        )}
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
      </div>

      <div class="np-body">
        {transcript?.open
          ? (
            <>
              {/* The episode, small: the transcript has the artwork's room. */}
              <div class="np-compact">
                <a
                  href="#show"
                  aria-label={`Open ${show.name}`}
                  onClick={(ev) => {
                    ev.preventDefault();
                    onOpenShow();
                  }}
                >
                  <ShowArt show={show} class="small" />
                </a>
                <div class="np-compact-text">
                  <div class="np-sub">
                    <span>{show.name} · {formatDate(e.publishedAt)}</span>
                    <DownloadMark
                      saved={saved}
                      progress={downloadProgress}
                      pending={downloadPending}
                    />
                  </div>
                  <h1 class="no-margin">
                    <a
                      href="#episode"
                      class="np-episode-link"
                      onClick={(ev) => {
                        ev.preventDefault();
                        onOpenEpisode();
                      }}
                    >
                      {e.title}
                    </a>
                  </h1>
                </div>
              </div>
              <TranscriptView
                state={transcript.state}
                lines={transcript.lines}
                current={transcript.current}
                note={transcript.note}
                onSeek={transcript.onSeek}
              />
            </>
          )
          : (
            <>
              {/* Takes the leftover height; the art scales to fit it. */}
              <div class="np-art-slot">
                <a
                  class="np-art-link"
                  href="#show"
                  aria-label={`Open ${show.name}`}
                  onClick={(ev) => {
                    ev.preventDefault();
                    onOpenShow();
                  }}
                >
                  <HeroArt show={show} />
                </a>
              </div>

              <div class="np-meta">
                <div class="np-sub">
                  <span>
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
                  </span>
                  <DownloadMark
                    saved={saved}
                    progress={downloadProgress}
                    pending={downloadPending}
                  />
                </div>
                <h1 class="no-margin">
                  <a
                    href="#episode"
                    class="np-episode-link"
                    onClick={(ev) => {
                      ev.preventDefault();
                      onOpenEpisode();
                    }}
                  >
                    {e.title}
                  </a>
                </h1>
              </div>
            </>
          )}

        <div class="np-scrubber">
          <input
            type="range"
            aria-label="Playback position"
            min={0}
            max={duration}
            step={1}
            value={Math.round(position)}
            aria-valuetext={`${formatClock(position)} of ${
              formatClock(duration)
            }${
              downloaded === undefined
                ? ""
                : `, ${Math.round(downloaded * 100)}% downloaded`
            }${ads?.length ? `, ${ads.length} ad breaks marked` : ""}`}
            style={{
              "--played": alongTrack(duration ? position / duration : 0),
              "--downloaded": alongTrack(downloaded ?? 0),
              "--ads": ads?.length ? adsOnTrack(ads) : undefined,
            }}
            // "input" fires all through a drag, "change" once on release.
            onInput={(ev) => onScrub(Number(ev.currentTarget.value))}
            onChange={onScrubEnd}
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
          onOpenSpeed={onOpenSpeed}
          onSkip={onSkip}
          onTogglePlay={onTogglePlay}
          onNext={onNext}
        />
      </div>
    </div>
  );
}
