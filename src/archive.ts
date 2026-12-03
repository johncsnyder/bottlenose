/**
 * Archiving an episode, which also removes its download from the device
 * (and stops one under way), unless that's turned off in More: an archived
 * episode is one that's done with, and its audio is only taking up room.
 */
import { signal } from "@preact/signals";
import type { Episode } from "./episodes.ts";
import { removeDownload } from "./library.ts";
import { nowPlaying, playing } from "./player.ts";
import { archived, toggleArchived } from "./state.ts";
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

/**
 * Archives an episode, or brings it back. Archiving removes its download,
 * if that's chosen; bringing it back downloads nothing. The download of the
 * episode that is playing is left, so that it isn't pulled from under the
 * player.
 */
export function toggleArchive(e: Episode): void {
  toggleArchived(e.id);
  if (!archived.ids.value.has(e.id) || !removeOnArchive.value) return;
  if (playing.value && nowPlaying.value?.id === e.id) return;
  void removeDownload(e).catch((err) =>
    console.warn("Download not removed on archiving", e.id, err)
  );
}
