/**
 * Playback state and controls.
 *
 * There is no audio source yet, so playback is simulated: while playing, the
 * position advances once a second by the current speed. Swapping in an
 * HTMLAudioElement later only touches this module.
 */
import { computed, signal } from "@preact/signals";
import type { Episode } from "./episodes.ts";
import {
  episodes,
  findEpisode,
  loadState,
  saveProgress,
  setProgress,
} from "./state.ts";
import * as store from "./store.ts";

export const SPEEDS = [1, 1.25, 1.5, 1.75, 2, 0.8];

const nowPlayingId = signal<string | undefined>(undefined);
export const nowPlaying = computed(() => findEpisode(nowPlayingId.value));
export const playing = signal(false);
export const speed = signal(SPEEDS[0]);
/** Whether the full-screen Now Playing view is open. */
export const playerOpen = signal(false);

export const duration = computed(() => (nowPlaying.value?.minutes ?? 0) * 60);
/** Playback position in seconds, derived from the episode's progress. */
export const position = computed(() =>
  (nowPlaying.value?.progress ?? 0) * duration.value
);

/** The episode after the current one in the feed, if any. */
export const upNext = computed((): Episode | undefined => {
  const list = episodes.value;
  const i = list.findIndex((e) => e.id === nowPlayingId.value);
  return list.slice(i + 1).find((e) => e.progress < 1);
});

export function seek(seconds: number): void {
  const e = nowPlaying.value;
  if (!e || duration.value === 0) return;
  const clamped = Math.min(duration.value, Math.max(0, seconds));
  setProgress(e.id, clamped / duration.value);
  if (clamped >= duration.value) {
    playing.value = false;
    void saveProgress();
  }
}

export const skip = (seconds: number) => seek(position.value + seconds);

export function togglePlay(): void {
  playing.value = !playing.value;
  if (!playing.value) void saveProgress();
}

export function cycleSpeed(): void {
  speed.value = SPEEDS[(SPEEDS.indexOf(speed.value) + 1) % SPEEDS.length];
  void store.set("speed", speed.value);
}

/** Starts an episode from its saved position (or the start if finished). */
export function play(e: Episode): void {
  void saveProgress();
  nowPlayingId.value = e.id;
  if (e.progress >= 1) setProgress(e.id, 0);
  playing.value = true;
  void store.set("nowPlaying", e.id);
}

export function playNext(): void {
  const next = upNext.value;
  if (next) play(next);
}

/** Opens the Now Playing view; the Android back button closes it. */
export function openPlayer(): void {
  if (playerOpen.value) return;
  playerOpen.value = true;
  history.pushState({ player: true }, "");
}

export function closePlayer(): void {
  if (!playerOpen.value) return;
  if (history.state?.player) history.back(); // popstate closes it
  else playerOpen.value = false;
}

addEventListener("popstate", () => (playerOpen.value = false));

// Simulated playback clock.
setInterval(() => {
  if (playing.value) skip(speed.value);
}, 1000);
// Persist position periodically and when the app is backgrounded.
setInterval(() => playing.value && void saveProgress(), 15_000);
addEventListener("pagehide", () => void saveProgress());

/** Restores app state, then the last episode and speed. */
export async function loadPlayer(): Promise<void> {
  await loadState();
  const [id, savedSpeed] = await Promise.all([
    store.get<string>("nowPlaying"),
    store.get<number>("speed"),
  ]);
  if (savedSpeed && SPEEDS.includes(savedSpeed)) speed.value = savedSpeed;
  // Until the user plays something, show the first in-progress episode.
  nowPlayingId.value = findEpisode(id)?.id ??
    episodes.value.find((e) => e.progress > 0 && e.progress < 1)?.id;
}
