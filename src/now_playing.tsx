import { backThen } from "./nav.ts";
import {
  buffering,
  closePlayer,
  cycleSpeed,
  downloaded,
  duration,
  endScrub,
  nowPlaying,
  playing,
  playNext,
  position,
  scrubTo,
  skip,
  speed,
  togglePlay,
  upNext,
} from "./player.ts";
import { openEpisode } from "./episode_detail.tsx";
import { openShow } from "./show_detail.tsx";
import { favorites, showOf } from "./state.ts";
import { NowPlayingScreen } from "./ui/now_playing_screen.tsx";

/** Now Playing: replaces the current screen (above the nav) while `playerOpen`. */
export function NowPlaying() {
  const e = nowPlaying.value;
  if (!e) return null;
  const show = showOf(e);
  return (
    <NowPlayingScreen
      episode={e}
      show={show}
      favorite={favorites.ids.value.has(e.id)}
      playing={playing.value}
      buffering={buffering.value}
      speed={speed.value}
      position={position.value}
      duration={duration.value}
      downloaded={downloaded.value}
      hasNext={!!upNext.value}
      onClose={closePlayer}
      onToggleFavorite={() => favorites.toggle(e.id)}
      // Close the player, then open the page beneath it.
      onOpenShow={() => backThen(() => openShow(show))}
      onOpenEpisode={() => backThen(() => openEpisode(e))}
      onScrub={scrubTo}
      onScrubEnd={endScrub}
      onSkip={skip}
      onCycleSpeed={cycleSpeed}
      onTogglePlay={togglePlay}
      onNext={playNext}
    />
  );
}
