/**
 * The sleep timer: stops playback after a number of minutes, or when the
 * episode in the player ends. It lasts until it has stopped playback or is
 * turned off, and isn't kept when the app closes.
 *
 * A timed one goes by the clock, not by counting ticks: timers run late (or
 * not at all for a while) once the app is in the background, so the time is
 * looked at each second, whenever the audio reports its position, and when
 * the app comes back into view.
 */
import { computed, signal } from "@preact/signals";
import { onPlaybackTick, pause, stopAtEpisodeEnd } from "./player.ts";

/** The lengths of time offered, in minutes. */
export const SLEEP_MINUTES: readonly number[] = [5, 15, 30, 45, 60];

/** When a timed one stops playback (ms since the epoch). */
const endsAt = signal<number | undefined>(undefined);
/** The time as of the last look at it. */
const now = signal(Date.now());

/** Seconds until a timed one stops playback; unset when there isn't one. */
export const sleepSecondsLeft = computed(() =>
  endsAt.value === undefined
    ? undefined
    : Math.max(0, Math.ceil((endsAt.value - now.value) / 1000))
);
/** Set to stop when the episode in the player ends. */
export const sleepAtEpisodeEnd = computed(() => stopAtEpisodeEnd.value);

let ticker: ReturnType<typeof setInterval> | undefined;

function clearTimed(): void {
  endsAt.value = undefined;
  clearInterval(ticker);
  ticker = undefined;
}

/** Stops playback if a timed one has run out. */
function check(): void {
  if (endsAt.value === undefined) return;
  now.value = Date.now();
  if (now.value < endsAt.value) return;
  clearTimed();
  pause();
}
onPlaybackTick(check);
addEventListener("visibilitychange", check);

/** Stops playback `minutes` from now, in place of any timer already set. */
export function sleepIn(minutes: number): void {
  stopAtEpisodeEnd.value = false;
  clearTimed();
  now.value = Date.now();
  endsAt.value = now.value + minutes * 60_000;
  ticker = setInterval(check, 1000);
}

/** Stops playback when the episode in the player ends, instead. */
export function sleepAtEnd(): void {
  clearTimed();
  stopAtEpisodeEnd.value = true;
}

/** Turns the sleep timer off. */
export function cancelSleep(): void {
  clearTimed();
  stopAtEpisodeEnd.value = false;
}
