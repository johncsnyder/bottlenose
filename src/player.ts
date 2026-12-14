/**
 * Playback state and controls.
 *
 * Episodes from a feed play through an <audio> element. One that has been
 * downloaded plays from the device (audio_stream.ts); any other is streamed:
 * the element is given the URL and fetches what it needs as it plays and
 * seeks, and nothing is kept.
 */
import { computed, signal } from "@preact/signals";
import { ChunkStream, type Cut } from "./audio_stream.ts";
import type { Episode } from "./episodes.ts";
import { back, pushView } from "./nav.ts";
import {
  findEpisode,
  inbox,
  loadState,
  markSeen,
  queue,
  savedAudio,
  saveProgress,
  setProgress,
} from "./state.ts";
import * as store from "./store.ts";

/** The speeds there are to play at, as multiples of normal, slowest first. */
export const SPEEDS = [0.8, 1, 1.25, 1.5, 1.75, 2];
/** Kept as the episode in the player once the user has emptied it. */
const NOTHING = "";

const nowPlayingId = signal<string | undefined>(undefined);
export const nowPlaying = computed(() => findEpisode(nowPlayingId.value));
export const playing = signal(false);
export const speed = signal(1);
/** Whether the full-screen Now Playing view is open. */
export const playerOpen = signal(false);

/**
 * An episode opened in Now Playing while a different one was playing. It is
 * only looked at: the other keeps playing until the user presses play here.
 * Unset when Now Playing closes or shows the episode in the player.
 */
const previewId = signal<string | undefined>(undefined);
export const preview = computed(() => findEpisode(previewId.value));

/** True while audio is loading and playback can't advance. */
export const buffering = signal(false);

const audio = new Audio();
audio.preload = "auto";
const on = (type: string, listener: () => void) =>
  audio.addEventListener(type, listener);

/** The episode loaded into `audio`, if any. */
interface Loaded {
  id: string;
  stream?: ChunkStream;
  /** Where to start (0..1), until `ready`. */
  startFraction: number;
  /** The element has metadata and is at the start position. */
  ready: boolean;
  /** Streamed from its address, not played from a download. */
  direct?: boolean;
  /** Streamed because its download wouldn't play. */
  fellBack?: boolean;
}
let loaded: Loaded | undefined;
/** Real duration in seconds, once the audio's metadata is known. */
const mediaDuration = signal<number | undefined>(undefined);

export const duration = computed(() =>
  mediaDuration.value ?? (nowPlaying.value?.minutes ?? 0) * 60
);
/**
 * Where the user is dragging the scrubber to, in seconds, while they drag.
 * Nothing is sought or loaded until they let go (see `scrubTo`).
 */
const scrub = signal<number | undefined>(undefined);
/** Playback was on when the drag began, and should pick up after it. */
let resumeAfterScrub = false;

/**
 * Position shown in seconds: where the scrubber is being dragged, else the
 * episode's progress.
 */
export const position = computed(() =>
  scrub.value ?? (nowPlaying.value?.progress ?? 0) * duration.value
);

/**
 * The queue as it will play: the episode that has waited longest first.
 * Leaves out the episode in the player and any that have been finished.
 */
export const upNextList = computed((): Episode[] =>
  [...queue.ids.value].reverse().map(findEpisode).filter((e): e is Episode =>
    !!e && e.id !== nowPlayingId.value && e.progress < 1
  )
);

/** The next unfinished episode after the current one in the Inbox. */
const nextInInbox = computed((): Episode | undefined => {
  const list = inbox.value;
  const i = list.findIndex((e) => e.id === nowPlayingId.value);
  return list.slice(i + 1).find((e) => e.progress < 1);
});

/**
 * What the "next" button plays: the first episode in the queue, else the one
 * after the current episode in the Inbox.
 */
export const upNext = computed((): Episode | undefined =>
  upNextList.value[0] ?? nextInInbox.value
);

/**
 * Set to stop when the current episode ends, in place of going on to the
 * queue's next (the sleep timer's "End of episode": sleep_timer.ts). It is
 * cleared once playback has stopped for it.
 */
export const stopAtEpisodeEnd = signal(false);

/**
 * The current episode has finished: goes on to the queue's next episode, and
 * stops when the queue has run out. Asked to stop here (`stopAtEpisodeEnd`),
 * it does, with the next episode put in the player ready to be started.
 */
function finished(): void {
  void saveProgress();
  const next = upNextList.value[0];
  if (stopAtEpisodeEnd.value) {
    stopAtEpisodeEnd.value = false;
    playing.value = false;
    if (next) cue(next);
    return;
  }
  if (next) play(next);
  else playing.value = false;
}

/**
 * Moves a queued episode to position `to` of the queue as listed (0 plays
 * next). Queued episodes that aren't listed keep their places at the end.
 */
export function moveInQueue(e: Episode, to: number): void {
  const listed = upNextList.value.map((q) => q.id).filter((id) => id !== e.id);
  listed.splice(Math.max(0, Math.min(to, listed.length)), 0, e.id);
  const shown = new Set(listed);
  const rest = [...queue.ids.value].filter((id) => !shown.has(id));
  // The set runs from last to play to first.
  queue.set([...rest, ...listed.reverse()]);
}

/**
 * The queue button: adds an episode to the end of the queue (see
 * `addToQueue`), or takes it out.
 */
export function toggleQueued(e: Episode): void {
  if (queue.ids.value.has(e.id)) queue.toggle(e.id);
  else addToQueue(e, "last");
}

/**
 * Lines an episode up in the queue: to play next, or last, after everything
 * else in it. One already in the queue is moved there. One that was already
 * played is marked unplayed on the way, since it's lined up to be played
 * again (and finished episodes aren't listed in the queue).
 */
export function addToQueue(e: Episode, where: "next" | "last"): void {
  const rest = [...queue.ids.value].filter((id) => id !== e.id);
  // The set runs from last to play to first.
  queue.set(where === "next" ? [...rest, e.id] : [e.id, ...rest]);
  if (e.progress >= 1) {
    setProgress(e.id, 0);
    void saveProgress();
  }
}

export function removeFromQueue(e: Episode): void {
  queue.remove([e.id]);
}

/** Something playback passes over (ads: see ad_marks.ts, `setSkipper`). */
export interface Skipper {
  /**
   * Where to carry on from instead, if anywhere, now that the episode has
   * played on from `from` to `to` (seconds, by itself and not by a seek);
   * or, with `from` the same as `to`, is about to play from there.
   */
  past(episodeId: string, from: number, to: number): number | undefined;
  /**
   * What of the episode's downloaded audio to leave out as it plays, so
   * that playback running into it hears none of it.
   */
  cuts(episodeId: string): readonly Cut[];
  /** Resolves once what's known of the episode is at hand to answer with. */
  ready(episode: Episode): Promise<void>;
}
let skipper: Skipper | undefined;
/** Where the audio was at its last update, if it has played on since. */
let lastTime: number | undefined;
/** The audio has been put somewhere (a seek) since its last update. */
let jumped = false;
/** A skip to this close to the end (seconds) ends the episode instead. */
const END_SECONDS = 0.5;

/**
 * Gives playback something to pass over. Only what playback runs into, or
 * is started at the very beginning of, is passed over: a seek into the
 * middle of it plays on.
 */
export function setSkipper(to: Skipper | undefined): void {
  skipper = to;
}

/**
 * Where to play from, asked to play from `at`: past what's skipped, if `at`
 * is the start of it. Decided before the audio starts, so none of it is
 * heard.
 */
const startingAt = (episodeId: string, at: number): number =>
  (fromDownload(episodeId) ? skipper?.past(episodeId, at, at) : undefined) ??
    at;

/**
 * The episode is playing (or about to) from its download. What's skipped
 * was found in that file: a copy streamed in its place, the download having
 * failed to play, has its ads elsewhere, so nothing in it is skipped.
 */
const fromDownload = (episodeId: string): boolean =>
  loaded?.id === episodeId && !!loaded.stream;

export function clearQueue(): void {
  queue.set([]);
}

function unload(): void {
  loaded?.stream?.close();
  loaded = undefined;
  lastTime = undefined;
  jumped = false;
  audio.pause();
  audio.removeAttribute("src");
  audio.load();
  mediaDuration.value = undefined;
  buffering.value = false;
}

function startPlayback(): void {
  audio.play().catch((err) => {
    // AbortError: interrupted by a pause or a new episode. Not a failure.
    if (err?.name === "AbortError") return;
    console.warn("Playback failed", err);
    playing.value = false;
  });
}

/** Streams: gives the element the URL, to fetch as it plays and seeks. */
function loadDirect(entry: Loaded, url: string): void {
  entry.stream?.close();
  entry.stream = undefined;
  entry.ready = false;
  entry.direct = true;
  audio.src = url;
  if (playing.value) startPlayback();
}

/** Loads an episode's audio, to start at its saved position. */
async function load(e: Episode): Promise<void> {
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
  if (!savedAudio.value.has(e.id)) return loadDirect(entry, url);
  const fallBack = (err: unknown) => {
    if (loaded !== entry) return;
    console.info("Streaming instead of playing the download:", err);
    entry.fellBack = true;
    entry.startFraction = findEpisode(e.id)?.progress ?? entry.startFraction;
    loadDirect(entry, url);
  };
  try {
    const stream = await ChunkStream.open(
      { id: e.id, url, durationHint: e.minutes * 60 },
      {
        onError: fallBack,
        cuts: () => skipper?.cuts(e.id) ?? [],
        // Playback has run out at something left out: on from its end.
        onCut: (end) => {
          if (
            loaded === entry && entry.ready && playing.value &&
            scrub.value === undefined
          ) {
            passOver(end);
          }
        },
      },
    );
    if (loaded !== entry) return;
    entry.stream = stream;
    let start = entry.startFraction * stream.duration;
    if (playing.value && skipper && stream.duration > 0) {
      await skipper.ready(e);
      if (loaded !== entry) return stream.close();
      start = Math.min(stream.duration, startingAt(e.id, start));
      entry.startFraction = start / stream.duration;
    }
    await stream.attach(audio, start);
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
  // Not once paused: an update still on its way then would undo what the
  // pause was for (marking the episode played, say).
  if (!loaded?.ready || audio.seeking || audio.paused || !(d > 0)) return;
  const now = audio.currentTime;
  setProgress(loaded.id, Math.min(1, now / d));
  // Playing on from where it was, or put somewhere else (a seek)?
  const from = jumped ? undefined : lastTime ?? now - 1;
  jumped = false;
  lastTime = now;
  if (from === undefined || !playing.value || scrub.value !== undefined) {
    return;
  }
  if (!fromDownload(loaded.id)) return;
  const to = skipper?.past(loaded.id, from, now);
  if (to !== undefined) passOver(to);
});

/** Carries on from `to` (seconds), past something skipped. */
function passOver(to: number): void {
  const d = audio.duration;
  if (!loaded || !(d > 0)) return;
  if (to < d - END_SECONDS) return seek(to);
  // Nothing left after it: the episode is over.
  setProgress(loaded.id, 1);
  audio.pause();
  finished();
}
on("seeking", () => (jumped = true));
on("waiting", () => {
  buffering.value = true;
  watchForStall();
});
on("canplay", () => (buffering.value = false));
on("playing", () => (buffering.value = false));
// Moving again: whatever was stuck isn't.
on("timeupdate", () => {
  if (!audio.paused && !audio.seeking && stallReloads) stallReloads = 0;
});

/** A download that waits this long (ms) without moving is stuck. */
const STALL_MS = 6000;
/** How many times a stuck download is loaded again before it's let be. */
const STALL_RELOADS = 2;
let stallTimer: ReturnType<typeof setTimeout> | undefined;
let stallReloads = 0;

/**
 * Looks again in a while at a download that has started waiting. Its audio
 * is on the device, so it has nothing to wait long for: if it's still
 * waiting at the same place, something has gone wrong in feeding it. That
 * is logged, with how things stand, and the episode is loaded afresh from
 * where it is. (Not a stream, which waits on the network, nor a buffer
 * that's full, which is being waited out.)
 */
function watchForStall(): void {
  clearTimeout(stallTimer);
  const entry = loaded;
  if (!entry?.stream) return;
  const at = audio.currentTime;
  stallTimer = setTimeout(() => {
    const e = nowPlaying.value;
    if (
      loaded !== entry || !entry.stream || !e || e.id !== entry.id ||
      !playing.value || !buffering.value || audio.currentTime !== at ||
      scrub.value !== undefined
    ) {
      return;
    }
    if (entry.stream.waitingForRoom) return watchForStall();
    console.warn(
      `Playback stuck for ${STALL_MS / 1000}s: ${entry.stream.describe()}`,
    );
    if (stallReloads >= STALL_RELOADS) return;
    stallReloads++;
    const d = audio.duration;
    void load({ ...e, progress: d > 0 ? Math.min(1, at / d) : e.progress });
  }, STALL_MS);
}
on("ended", () => {
  if (!loaded) return;
  setProgress(loaded.id, 1);
  finished();
});
// Keep our state in step when something else pauses or resumes the audio
// (headphones unplugged, a call, media keys).
on("pause", () => {
  // Not while scrubbing: that pause is ours, and playback resumes after.
  if (scrub.value !== undefined) return;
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
  let clamped = Math.min(duration.value, Math.max(0, seconds));
  // Playing: straight past anything skipped that this is the start of.
  if (playing.value) {
    clamped = Math.min(duration.value, startingAt(e.id, clamped));
  }
  setProgress(e.id, clamped / duration.value);
  if (loaded?.id === e.id) {
    // The audio rebuffers at the new position.
    if (loaded.ready) {
      audio.currentTime = clamped;
    } else {
      loaded.startFraction = clamped / duration.value;
      loaded.stream?.setStart(clamped);
    }
  } else if (clamped >= duration.value) {
    // Not loaded (only shown in the player): put at its end, it's played.
    void saveProgress();
  }
}

export const skip = (seconds: number) => seek(position.value + seconds);

/**
 * Follows the scrubber while the user drags it. The audio is paused for the
 * length of the drag and nothing is sought or fetched, so it doesn't stutter
 * through every position on the way; `endScrub` does the one real seek.
 */
export function scrubTo(seconds: number): void {
  if (!nowPlaying.value || duration.value === 0) return;
  if (scrub.value === undefined) {
    resumeAfterScrub = playing.value;
    scrub.value = seconds; // set first: the pause handler checks it
    audio.pause();
  }
  scrub.value = Math.min(duration.value, Math.max(0, seconds));
}

/** The user let go of the scrubber: seek there, and resume if it was playing. */
export function endScrub(): void {
  const target = scrub.value;
  if (target === undefined) return;
  scrub.value = undefined;
  const resume = resumeAfterScrub;
  resumeAfterScrub = false;
  seek(target);
  // `playing` stayed on through the drag unless the seek ran off the end.
  if (resume && playing.value && loaded?.ready) startPlayback();
}

export function togglePlay(): void {
  const e = nowPlaying.value;
  // A played episode starts again from the beginning.
  const again = !!e && e.progress >= 1;
  playing.value = !playing.value;
  if (playing.value && e) {
    // Starting an episode that was only cued: as `play` would.
    markSeen(e.id);
    if (again) setProgress(e.id, 0);
    if (queue.ids.value.has(e.id)) queue.toggle(e.id);
  }
  if (!playing.value) {
    // Pausing keeps what's buffered, so resuming doesn't reload.
    audio.pause();
    void saveProgress();
  } else if (e?.audioUrl) {
    // Loaded afresh if it was being streamed and has been downloaded
    // since: from the download, its ads can be skipped. (Not as it plays:
    // the two copies may differ in their ads, and so in where things are.)
    const downloadedSince = !!loaded?.direct && !loaded.fellBack &&
      savedAudio.value.has(e.id);
    if (loaded?.id !== e.id || downloadedSince) void load(e);
    else {
      // The audio may be loaded partway through: when it was marked played
      // where it had got to, rather than played to its end.
      const rewind = again || audio.ended;
      if (loaded.ready) {
        const at = startingAt(e.id, rewind ? 0 : audio.currentTime);
        if (at !== audio.currentTime) audio.currentTime = at;
      } else if (rewind) {
        loaded.startFraction = 0;
        loaded.stream?.setStart(0);
      }
      startPlayback();
    }
  }
}

/** Pauses playback, if it's on. */
export function pause(): void {
  if (playing.value) togglePlay();
}

/**
 * Calls `listener` each time the audio reports its position while it plays
 * (a few times a second), which goes on with the app in the background,
 * where timers run late.
 */
export function onPlaybackTick(listener: () => void): void {
  on("timeupdate", listener);
}

/** Marks an episode played, or unplayed if it already is. */
export function togglePlayed(e: Episode): void {
  // Marking the playing episode as played stops it first.
  if (nowPlayingId.value === e.id && playing.value) togglePlay();
  setProgress(e.id, e.progress >= 1 ? 0 : 1);
  void saveProgress();
}

/** Plays at `value` times normal speed, if that's one of `SPEEDS`. */
export function setSpeed(value: number): void {
  if (!SPEEDS.includes(value)) return;
  speed.value = value;
  audio.playbackRate = value;
  void store.set("speed", value);
}

/**
 * `e` is taking the player. It leaves the queue (its turn has come), and
 * the episode it takes over from goes to the front of the queue, to carry
 * on after it. Unless that one is finished, or was only ever looked at
 * (never played).
 */
function handOver(e: Episode): void {
  const previous = nowPlaying.value;
  const waits = !!previous && previous.id !== e.id && previous.progress < 1 &&
    (playing.value || previous.progress > 0);
  const ids = [...queue.ids.value];
  const rest = ids.filter((id) => id !== e.id && id !== previous?.id);
  // The set runs from last to play to first.
  const next = waits ? [...rest, previous.id] : ids.filter((id) => id !== e.id);
  if (next.join() !== ids.join()) queue.set(next);
}

/**
 * Starts an episode from its saved position (or the start if finished). The
 * episode that was in the player waits at the front of the queue.
 */
export function play(e: Episode): void {
  void saveProgress();
  previewId.value = undefined;
  markSeen(e.id);
  handOver(e);
  nowPlayingId.value = e.id;
  if (e.progress >= 1) setProgress(e.id, 0);
  playing.value = true;
  void store.set("nowPlaying", e.id);
  void load({ ...e, progress: e.progress >= 1 ? 0 : e.progress });
}

/**
 * Shows an episode in Now Playing without starting it; it plays from its
 * saved position when the user presses play. If another episode is playing
 * it carries on, and this one is only a `preview` until then. Otherwise this
 * becomes the episode in the player, and one it replaces partway through
 * waits at the front of the queue.
 */
export function cue(e: Episode): void {
  previewId.value = undefined;
  if (nowPlayingId.value === e.id) return;
  if (playing.value) {
    previewId.value = e.id;
    return;
  }
  void saveProgress();
  playing.value = false;
  unload();
  handOver(e);
  nowPlayingId.value = e.id;
  void store.set("nowPlaying", e.id);
}

/**
 * Takes the episode out of the player, stopping it if it's playing. Its
 * position is kept. Nothing takes its place: the queue waits to be started.
 */
export function eject(): void {
  if (!nowPlayingId.value) return;
  playing.value = false;
  unload();
  void saveProgress();
  nowPlayingId.value = undefined;
  void store.set("nowPlaying", NOTHING);
}

/**
 * The "next" button: moves on to the next episode, leaving the one that was
 * in the player marked as played.
 */
export function playNext(): void {
  const next = upNext.value;
  if (!next) return;
  const skipped = nowPlayingId.value;
  if (skipped) setProgress(skipped, 1);
  play(next);
}

/** Opens the Now Playing view; the Android back button closes it. */
export function openPlayer(): void {
  if (playerOpen.value) return;
  playerOpen.value = true;
  pushView(() => {
    playerOpen.value = false;
    previewId.value = undefined;
  });
}

/** Moves a previewed episode's saved position by `seconds`. */
export function seekPreview(seconds: number): void {
  const e = preview.value;
  const length = (e?.minutes ?? 0) * 60;
  if (!e || length === 0) return;
  setProgress(e.id, Math.min(1, Math.max(0, seconds / length)));
  void saveProgress();
}

export const closePlayer = back;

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
  if (id === NOTHING) return;
  nowPlayingId.value = findEpisode(id)?.id;
}
