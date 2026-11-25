/**
 * Playback state and controls.
 *
 * Episodes from a feed play through an <audio> element: streamed in cached
 * chunks where the host allows it (audio_stream.ts), otherwise by handing an
 * element the URL. Starting and stopping fade briefly to avoid clicks. The sample episodes have no audio, so their playback is
 * simulated: the position advances once a second by the current speed.
 */
import { computed, signal } from "@preact/signals";
import { ChunkStream } from "./audio_stream.ts";
import type { Episode } from "./episodes.ts";
import { type Fader, gainFader, volumeFader } from "./fade.ts";
import { back, pushView } from "./nav.ts";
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

/** True while audio is loading and playback can't advance. */
export const buffering = signal(false);

/**
 * Two elements, because they fade differently (see fade.ts): chunked streams
 * play through a Web Audio gain node, which would silence audio from hosts
 * that don't allow cross-origin reads, so those use a plain element.
 */
const streamAudio = new Audio();
const directAudio = new Audio();
const faders = new Map<HTMLAudioElement, Fader>([
  [streamAudio, gainFader(streamAudio)],
  [directAudio, volumeFader(directAudio)],
]);
/** The element in use. */
let audio = streamAudio;
const fader = () => faders.get(audio)!;

/** Listens on whichever element is in use. */
function on(type: string, listener: () => void): void {
  for (const el of faders.keys()) {
    el.preload = "auto";
    el.addEventListener(type, () => {
      if (el === audio) listener();
    });
  }
}

/** The episode loaded into `audio`, if any. */
interface Loaded {
  id: string;
  stream?: ChunkStream;
  /** Where to start (0..1), until `ready`. */
  startFraction: number;
  /** The element has metadata and is at the start position. */
  ready: boolean;
}
let loaded: Loaded | undefined;
/** Real duration in seconds, once the audio's metadata is known. */
const mediaDuration = signal<number | undefined>(undefined);

export const duration = computed(() =>
  mediaDuration.value ?? (nowPlaying.value?.minutes ?? 0) * 60
);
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

function unload(): void {
  loaded?.stream?.close();
  loaded = undefined;
  for (const el of faders.keys()) {
    el.pause();
    el.removeAttribute("src");
    el.load();
  }
  audio = streamAudio;
  mediaDuration.value = undefined;
  buffering.value = false;
}

/** Starts or resumes the audio, fading in (see the "playing" listener). */
function startPlayback(): void {
  if (!audio.paused) {
    // Still fading out from a pause: turn the fade around.
    void fader().fadeIn();
    return;
  }
  fader().silence();
  audio.play().catch((err) => {
    // AbortError: interrupted by a pause or a new episode. Not a failure.
    if (err?.name === "AbortError") return;
    console.warn("Playback failed", err);
    playing.value = false;
  });
}

/** Gives the element the URL and lets the browser stream it. */
function loadDirect(entry: Loaded, url: string): void {
  entry.stream?.close();
  entry.stream = undefined;
  entry.ready = false;
  streamAudio.removeAttribute("src");
  streamAudio.load();
  audio = directAudio;
  audio.playbackRate = speed.value;
  audio.src = url;
  if (playing.value) startPlayback();
}

/** Loads an episode's audio, to start at its saved position. */
async function load(e: Episode): Promise<void> {
  if (!audio.paused) await fader().fadeOut().catch(() => {});
  unload();
  const url = e.audioUrl;
  if (!url) return;
  const entry: Loaded = {
    id: e.id,
    startFraction: e.progress < 1 ? e.progress : 0,
    ready: false,
  };
  loaded = entry;
  buffering.value = true;
  audio.playbackRate = speed.value;
  const fallBack = (err: unknown) => {
    if (loaded !== entry) return;
    console.info("Streaming without the chunk cache:", err);
    entry.startFraction = findEpisode(e.id)?.progress ?? entry.startFraction;
    loadDirect(entry, url);
  };
  try {
    const stream = await ChunkStream.prepare(
      { id: e.id, url, durationHint: e.minutes * 60 },
      fallBack,
    );
    if (loaded !== entry) return;
    entry.stream = stream;
    await stream.attach(audio, entry.startFraction * stream.duration);
    if (loaded !== entry) return stream.close();
    if (playing.value) startPlayback();
  } catch (err) {
    fallBack(err);
  }
}

on("loadedmetadata", () => {
  if (!loaded || loaded.ready) return;
  const d = audio.duration;
  if (loaded.startFraction > 0 && Number.isFinite(d)) {
    audio.currentTime = loaded.startFraction * d;
  }
  loaded.ready = true;
  loaded.stream?.settle();
});
on("durationchange", () => {
  const d = audio.duration;
  mediaDuration.value = Number.isFinite(d) && d > 0 ? d : undefined;
});
on("timeupdate", () => {
  const d = audio.duration;
  if (!loaded?.ready || audio.seeking || !(d > 0)) return;
  setProgress(loaded.id, Math.min(1, audio.currentTime / d));
});
on("waiting", () => (buffering.value = true));
on("canplay", () => (buffering.value = false));
on("playing", () => {
  buffering.value = false;
  void fader().fadeIn();
});
on("ended", () => {
  if (!loaded) return;
  setProgress(loaded.id, 1);
  playing.value = false;
  void saveProgress();
});
// Keep our state in step when something else pauses or resumes the audio
// (headphones unplugged, a call, media keys).
on("pause", () => {
  if (loaded?.ready && !audio.ended) playing.value = false;
});
on("play", () => {
  if (loaded) playing.value = true;
});
on("error", () => {
  if (!loaded) return;
  console.warn("Audio failed to load", audio.error);
  buffering.value = false;
  playing.value = false;
});

export function seek(seconds: number): void {
  const e = nowPlaying.value;
  if (!e || duration.value === 0) return;
  const clamped = Math.min(duration.value, Math.max(0, seconds));
  setProgress(e.id, clamped / duration.value);
  if (loaded?.id === e.id) {
    // The audio rebuffers at the new position (see ChunkStream).
    if (loaded.ready) {
      audio.currentTime = clamped;
    } else {
      loaded.startFraction = clamped / duration.value;
      loaded.stream?.setStart(clamped);
    }
  } else if (clamped >= duration.value) {
    playing.value = false;
    void saveProgress();
  }
}

export const skip = (seconds: number) => seek(position.value + seconds);

export function togglePlay(): void {
  const e = nowPlaying.value;
  playing.value = !playing.value;
  if (!playing.value) {
    // Fade out, then pause (unless play was tapped again meanwhile).
    // Pausing keeps what's buffered, so resuming doesn't reload.
    const el = audio;
    if (!el.paused) {
      const pause = () => {
        if (!playing.value) el.pause();
      };
      // Pause even if the fade fails.
      void fader().fadeOut().then(pause, pause);
    }
    void saveProgress();
  } else if (e?.audioUrl) {
    if (loaded?.id !== e.id) void load(e);
    else {
      if (audio.ended) audio.currentTime = 0;
      startPlayback();
    }
  }
}

export function cycleSpeed(): void {
  speed.value = SPEEDS[(SPEEDS.indexOf(speed.value) + 1) % SPEEDS.length];
  for (const el of faders.keys()) el.playbackRate = speed.value;
  void store.set("speed", speed.value);
}

/** Starts an episode from its saved position (or the start if finished). */
export function play(e: Episode): void {
  void saveProgress();
  nowPlayingId.value = e.id;
  if (e.progress >= 1) setProgress(e.id, 0);
  playing.value = true;
  void store.set("nowPlaying", e.id);
  void load({ ...e, progress: e.progress >= 1 ? 0 : e.progress });
}

export function playNext(): void {
  const next = upNext.value;
  if (next) play(next);
}

/** Opens the Now Playing view; the Android back button closes it. */
export function openPlayer(): void {
  if (playerOpen.value) return;
  playerOpen.value = true;
  pushView(() => (playerOpen.value = false));
}

export const closePlayer = back;

// Simulated playback clock, for episodes without audio.
setInterval(() => {
  if (playing.value && !loaded) skip(speed.value);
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
