/**
 * Marking several episodes played at once (all of a show's, all of the
 * Inbox's), said with a notice that offers to undo it for a few seconds.
 */
import { batch } from "@preact/signals";
import { type Episode, isPlayed, pluralize } from "./episodes.ts";
import { NOTICE_MS, showNotice } from "./library.ts";
import { nowPlaying, playing } from "./player.ts";
import { findEpisode, saveProgress, setProgress } from "./state.ts";

/**
 * Marks as played those of `list` that aren't yet. Not the episode that is
 * playing, which is left to play on. Undoing puts each back where it had
 * got to, unless it has been played from since.
 */
export function markAllPlayed(list: Episode[]): void {
  const playingId = playing.value ? nowPlaying.value?.id : undefined;
  const marked = list.filter((e) => !isPlayed(e) && e.id !== playingId);
  if (!marked.length) return;
  batch(() => marked.forEach((e) => setProgress(e.id, 1)));
  void saveProgress();
  showNotice(
    `${pluralize(marked.length, "episode")} marked played`,
    NOTICE_MS,
    {
      label: "Undo",
      run: () => {
        batch(() => {
          for (const e of marked) {
            const now = findEpisode(e.id);
            if (now && isPlayed(now)) setProgress(e.id, e.progress);
          }
        });
        void saveProgress();
      },
    },
  );
}
