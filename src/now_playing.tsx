import { adFractions, adMarks, detectAds } from "./ad_marks.ts";
import { signal } from "@preact/signals";
import { useEffect, useMemo, useState } from "preact/hooks";
import { formatClock, isPlayed } from "./episodes.ts";
import { toggleDownload } from "./library.ts";
import { back, backThen, pushView } from "./nav.ts";
import {
  buffering,
  closePlayer,
  duration,
  endScrub,
  nowPlaying,
  play,
  playing,
  playNext,
  position,
  preview,
  scrubTo,
  seek,
  seekPreview,
  setSpeed,
  skip,
  speed,
  SPEEDS,
  togglePlay,
  togglePlayed,
  upNext,
} from "./player.ts";
import { openEpisode } from "./episode_detail.tsx";
import { shareEpisode } from "./share.ts";
import { openShow } from "./show_detail.tsx";
import {
  downloading,
  favorites,
  pendingDownloads,
  savedAudio,
  savedIds,
  showOf,
} from "./state.ts";
import {
  cancelSleep,
  SLEEP_MINUTES,
  sleepAtEnd,
  sleepAtEpisodeEnd,
  sleepIn,
  sleepSecondsLeft,
} from "./sleep_timer.ts";
import {
  fileToShow,
  lengthMismatch,
  paragraphsOf,
  showToFile,
  type Word,
  wordAt,
} from "./transcript.ts";
import { loadTranscript, transcripts } from "./transcripts.ts";
import { AdInfo, type AdInfoLine } from "./ui/ad_info.tsx";
import type { TranscriptLine } from "./ui/transcript_view.tsx";
import { EpisodeMenu } from "./ui/episode_menu.tsx";
import { NowPlayingScreen } from "./ui/now_playing_screen.tsx";
import { SleepMenu } from "./ui/sleep_menu.tsx";
import { SpeedMenu } from "./ui/speed_menu.tsx";

/**
 * The transcript is shown in the artwork's place. Kept while the app is
 * open: whoever reads along with one episode likely will with the next.
 */
const transcriptOpen = signal(false);

/** The ads in a file, as stretches of it (seconds). */
type Ads = readonly { start: number; end: number }[];
const NO_ADS: Ads = [];
const NO_WORDS: readonly Word[] = [];

/**
 * A transcript as Now Playing shows it: in paragraphs, each with when it
 * begins as the player counts time (the file's, ads and all), and a line
 * before the one that follows each ad.
 */
function transcriptLines(words: readonly Word[], ads: Ads): TranscriptLine[] {
  // The word each ad comes before, with how long the ad is.
  const breaks = new Map<number, string>();
  for (const ad of ads) {
    const next = wordAt(words, fileToShow(ad.start, ads) - 0.001) + 1;
    if (next >= words.length) continue;
    breaks.set(next, `Ad break · ${formatClock(ad.end - ad.start)}`);
  }
  return paragraphsOf(words, new Set(breaks.keys())).map((p) => ({
    speaker: p.speaker,
    at: formatClock(showToFile(p.start, ads)),
    first: p.first,
    words: words.slice(p.first, p.first + p.count).map((w) => w.text),
    breakBefore: breaks.get(p.first),
  }));
}

/** How long an ad is, in words: "17 s", "1 min 16 s". */
function adLength(seconds: number): string {
  const s = Math.round(seconds);
  return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${s % 60} s`;
}

/** What the ad info sheet says of an episode: its ads, or why there are none. */
function adInfoOf(
  episodeId: string,
): { summary: string; breaks: AdInfoLine[][]; note?: string; known?: number } {
  const nothing = (summary: string, note: string) => ({
    summary,
    breaks: [],
    note,
  });
  if (!detectAds.value) {
    return nothing("Not looked for", "Auto-detect ads is turned off, in More.");
  }
  if (!savedAudio.value.has(episodeId)) {
    return nothing(
      "Not downloaded",
      "Ads are only looked for in downloaded episodes.",
    );
  }
  const marks = adMarks.value.get(episodeId);
  if (!marks) return nothing("Looking…", "Still looking through the file.");
  const parts = marks.parts ?? [];
  if (!parts.length) {
    return {
      ...nothing("No ads found", "No ads were found."),
      known: marks.known,
    };
  }
  const total = parts.reduce((n, p) => n + p.end - p.start, 0);
  const byPrint = parts.filter((p) => p.how !== "joins").length;
  return {
    summary: `${parts.length} ${parts.length === 1 ? "ad" : "ads"} · ${
      formatClock(total)
    } in all · ${byPrint} by fingerprint`,
    // Break by break: the ads that play back to back, together.
    breaks: marks.ranges.map((r) =>
      parts.filter((p) => p.start >= r.start - 0.01 && p.end <= r.end + 0.01)
        .map((p) => ({
          when: `${formatClock(p.start)} – ${formatClock(p.end)}`,
          length: adLength(p.end - p.start),
          how: p.how,
        }))
    ).filter((lines) => lines.length > 0),
    known: marks.known,
  };
}

/**
 * Now Playing: replaces the current screen (above the nav) while `playerOpen`.
 *
 * An episode opened while another is playing (`preview`) is shown paused at
 * its saved position, which the scrubber and skip buttons move; pressing
 * play starts it in place of the other. Both cases render the one screen
 * element, so going from preview to playing doesn't replay its slide-up.
 */
export function NowPlaying() {
  // Where a previewed episode's scrubber is being dragged to, in seconds.
  const [scrub, setScrub] = useState<number>();
  // The sleep timer's menu is open. Android's back button closes it.
  const [sleepMenu, setSleepMenu] = useState(false);
  // The playback speed's menu is open. The same goes for it.
  const [speedMenu, setSpeedMenu] = useState(false);
  // So is the episode's menu of actions (the header's "more" button).
  const [menu, setMenu] = useState(false);
  // And what ads were found in the episode (from that menu).
  const [adInfo, setAdInfo] = useState(false);
  const sleepLeft = sleepSecondsLeft.value;
  const sleepAtEnding = sleepAtEpisodeEnd.value;
  /** Closes the sleep timer's menu, then does what was chosen in it. */
  const chooseSleep = (set: () => void) => {
    set();
    back();
  };
  const previewed = preview.value;
  const e = previewed ?? nowPlaying.value;

  // The episode's transcript, if it has one: fetched once it's asked for.
  const hasTranscript = !!e?.transcriptUrl;
  const reading = hasTranscript && transcriptOpen.value;
  useEffect(() => {
    if (e && reading) void loadTranscript(e);
  }, [e?.id, reading]);
  const held = e && transcripts.value.get(e.id);
  const words = held?.status === "ready" ? held.words : NO_WORDS;
  // Its times are the show's; the file's are later by the ads before them.
  const marks = e && detectAds.value && savedAudio.value.has(e.id)
    ? adMarks.value.get(e.id)
    : undefined;
  const ads: Ads = marks?.ranges ?? NO_ADS;
  const lines = useMemo(() => transcriptLines(words, ads), [words, ads]);

  if (!e) return null;
  const show = showOf(e);
  const length = e.minutes * 60;
  const at = scrub ?? e.progress * length;
  // Where playback is, in the file; and how long the audio is, if known.
  const now = previewed ? at : position.value;
  const audioSeconds = marks?.duration ?? (previewed ? 0 : duration.value);
  const adSeconds = ads.reduce((n, ad) => n + ad.end - ad.start, 0);
  const over = lengthMismatch(audioSeconds - adSeconds, e.seconds ?? 0);
  return (
    <>
      {sleepMenu && (
        <SleepMenu
          minutes={SLEEP_MINUTES}
          left={sleepLeft}
          atEpisodeEnd={sleepAtEnding}
          onClose={() => back()}
          onMinutes={(m) => chooseSleep(() => sleepIn(m))}
          onEpisodeEnd={() => chooseSleep(sleepAtEnd)}
          onOff={() => chooseSleep(cancelSleep)}
        />
      )}
      {speedMenu && (
        <SpeedMenu
          speeds={SPEEDS}
          value={speed.value}
          onChoose={(s) => {
            setSpeed(s);
            back();
          }}
          onClose={() => back()}
        />
      )}
      {menu && (
        // What the player's own buttons don't already do. Play, share and
        // favorite are on the screen behind it.
        <EpisodeMenu
          episode={e}
          show={show}
          saved={savedIds.value.has(e.id)}
          downloadProgress={downloading.value.get(e.id)}
          downloadPending={pendingDownloads.value.has(e.id)}
          played={isPlayed(e)}
          onClose={() => back()}
          onToggleDownload={() => {
            back();
            void toggleDownload(e);
          }}
          onTogglePlayed={() => {
            back();
            togglePlayed(e);
          }}
          // Close the menu, then the player, then open the page beneath it.
          onOpenEpisode={() => backThen(() => backThen(() => openEpisode(e)))}
          onOpenShow={() => backThen(() => backThen(() => openShow(show)))}
          // Closes the menu, then opens the sheet in its place.
          onShowAdInfo={() =>
            backThen(() => {
              setAdInfo(true);
              pushView(() => setAdInfo(false));
            })}
        />
      )}
      {adInfo && <AdInfo {...adInfoOf(e.id)} onClose={() => back()} />}
      <NowPlayingScreen
        transcript={hasTranscript
          ? {
            open: transcriptOpen.value,
            onToggle: () => (transcriptOpen.value = !transcriptOpen.value),
            state: held?.status ?? "loading",
            lines,
            current: wordAt(words, fileToShow(now, ads)),
            note: over
              ? `This audio runs ${
                formatClock(over)
              } longer than the episode should. An ad may have been missed, so the transcript can be out of step after it.`
              : undefined,
            onSeek: (index) => {
              const to = showToFile(words[index].start, ads);
              if (previewed) seekPreview(to);
              else seek(to);
            },
          }
          : undefined}
        onOpenMenu={() => {
          setMenu(true);
          pushView(() => setMenu(false));
        }}
        sleep={sleepLeft !== undefined
          ? formatClock(sleepLeft)
          : sleepAtEnding
          ? "End"
          : undefined}
        onOpenSleep={() => {
          setSleepMenu(true);
          pushView(() => setSleepMenu(false));
        }}
        onShare={() => void shareEpisode(e, show)}
        episode={e}
        show={show}
        favorite={favorites.ids.value.has(e.id)}
        speed={speed.value}
        onClose={closePlayer}
        onToggleFavorite={() => favorites.toggle(e.id)}
        // Close the player, then open the page beneath it.
        onOpenShow={() => backThen(() => openShow(show))}
        onOpenEpisode={() => backThen(() => openEpisode(e))}
        onOpenSpeed={() => {
          setSpeedMenu(true);
          pushView(() => setSpeedMenu(false));
        }}
        // All of it once saved; how far along while it downloads.
        downloaded={savedAudio.value.has(e.id)
          ? 1
          : downloading.value.get(e.id)}
        saved={savedIds.value.has(e.id)}
        downloadProgress={downloading.value.get(e.id)}
        downloadPending={pendingDownloads.value.has(e.id)}
        ads={adFractions(e.id)}
        {...(previewed
          ? {
            playing: false,
            buffering: false,
            position: at,
            duration: length,
            hasNext: false,
            onScrub: setScrub,
            onScrubEnd: () => {
              if (scrub !== undefined) seekPreview(scrub);
              setScrub(undefined);
            },
            onSkip: (seconds: number) => seekPreview(at + seconds),
            onTogglePlay: () => play(e),
            onNext: () => {},
          }
          : {
            playing: playing.value,
            buffering: buffering.value,
            position: position.value,
            duration: duration.value,
            hasNext: !!upNext.value,
            onScrub: scrubTo,
            onScrubEnd: endScrub,
            onSkip: skip,
            onTogglePlay: togglePlay,
            onNext: playNext,
          })}
      />
    </>
  );
}
