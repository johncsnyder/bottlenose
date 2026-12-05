/**
 * Archiving an episode, which also removes its download from the device
 * (and stops one under way), unless that's turned off in More: an archived
 * episode is one that's done with, and its audio is only taking up room.
 *
 * Archiving is said with a notice that offers to undo it, for a few seconds.
 * The download is left until the offer is past, so that undoing has nothing
 * to fetch again.
 */
import { signal } from "@preact/signals";
import type { Episode } from "./episodes.ts";
import { pluralize } from "./episodes.ts";
import { NOTICE_MS, removeDownload, showNotice } from "./library.ts";
import { nowPlaying, playing } from "./player.ts";
import { addedAt, archived, setAddedAt, toggleArchived } from "./state.ts";
import * as store from "./store.ts";

const KEY = "removeOnArchive";

/** Archiving an episode removes its download. On unless turned off. */
export const removeOnArchive = signal(true);

export function setRemoveOnArchive(on: boolean): void {
  removeOnArchive.value = on;
  void store.set(KEY, on);
}

/** Reads the setting as it was left. */
export async function loadArchiveSettings(): Promise<void> {
  const on = await store.get<boolean>(KEY).catch(() => undefined);
  if (on !== undefined) removeOnArchive.value = on;
}

/** The episodes just archived, while that can still be undone. */
let undoable: {
  episodes: Episode[];
  /** When those of them that were new were put in the Inbox. */
  added: Map<string, number>;
  timer: ReturnType<typeof setTimeout>;
} | undefined;

/**
 * The offer to undo is past: the downloads of the episodes archived are
 * removed, if that's chosen. Not the download of one brought back since, nor
 * of the episode that is playing, so that it isn't pulled from under the
 * player.
 */
function settle(): void {
  if (!undoable) return;
  const { episodes, timer } = undoable;
  clearTimeout(timer);
  undoable = undefined;
  if (!removeOnArchive.value) return;
  for (const e of episodes) {
    if (!archived.ids.value.has(e.id)) continue;
    if (playing.value && nowPlaying.value?.id === e.id) continue;
    void removeDownload(e).catch((err) =>
      console.warn("Download not removed on archiving", e.id, err)
    );
  }
}

/** Brings back the episodes just archived, new again if they were. */
function undo(): void {
  if (!undoable) return;
  const { episodes, added, timer } = undoable;
  clearTimeout(timer);
  undoable = undefined;
  for (const e of episodes) {
    if (archived.ids.value.has(e.id)) toggleArchived(e.id);
  }
  if (added.size) setAddedAt(new Map([...addedAt.value, ...added]));
}

/**
 * Archives episodes, and says so with a notice that offers to undo it. An
 * earlier offer ends as this one is made.
 */
export function archive(list: Episode[]): void {
  const episodes = list.filter((e) => !archived.ids.value.has(e.id));
  if (!episodes.length) return;
  settle();
  // Archiving ends an episode's being new: undoing gives that back.
  const added = new Map(
    episodes.flatMap((e) => {
      const at = addedAt.value.get(e.id);
      return at === undefined ? [] : [[e.id, at] as const];
    }),
  );
  for (const e of episodes) toggleArchived(e.id);
  undoable = { episodes, added, timer: setTimeout(settle, NOTICE_MS) };
  showNotice(
    episodes.length === 1
      ? "Episode archived"
      : `${pluralize(episodes.length, "episode")} archived`,
    NOTICE_MS,
    { label: "Undo", run: undo },
  );
}

/**
 * Archives an episode (see `archive`), or brings it back. Bringing it back
 * downloads nothing.
 */
export function toggleArchive(e: Episode): void {
  if (archived.ids.value.has(e.id)) toggleArchived(e.id);
  else archive([e]);
}
