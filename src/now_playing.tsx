import { adFractions } from "./ad_marks.ts";
import { useState } from "preact/hooks";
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
import { EpisodeMenu } from "./ui/episode_menu.tsx";
import { NowPlayingScreen } from "./ui/now_playing_screen.tsx";
import { SleepMenu } from "./ui/sleep_menu.tsx";
import { SpeedMenu } from "./ui/speed_menu.tsx";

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
  const sleepLeft = sleepSecondsLeft.value;
  const sleepAtEnding = sleepAtEpisodeEnd.value;
  /** Closes the sleep timer's menu, then does what was chosen in it. */
  const chooseSleep = (set: () => void) => {
    set();
    back();
  };
  const previewed = preview.value;
  const e = previewed ?? nowPlaying.value;
  if (!e) return null;
  const show = showOf(e);
  const length = e.minutes * 60;
  const at = scrub ?? e.progress * length;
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
        />
      )}
      <NowPlayingScreen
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
