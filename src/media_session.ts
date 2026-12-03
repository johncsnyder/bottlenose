/**
 * Tells the system what's playing, so it can show the episode and its
 * controls on the lock screen, in the notification shade and on headsets,
 * and does what's pressed there.
 *
 * In the Android app this goes to native code (PlaybackService.java), which
 * also keeps playback going while the app is out of sight. In a browser it
 * goes to the Media Session API, where there is one.
 */
import { Capacitor, registerPlugin } from "@capacitor/core";
import type { PluginListenerHandle } from "@capacitor/core";
import { effect } from "@preact/signals";
import {
  buffering,
  duration,
  nowPlaying,
  playing,
  playNext,
  seek,
  skip,
  speed,
  togglePlay,
  upNext,
} from "./player.ts";
import { artworkUrlFor } from "./shows.ts";
import { findShow } from "./state.ts";

/** Seconds the skip buttons move, as in Now Playing. */
const BACK_SECONDS = 10;
const FORWARD_SECONDS = 30;
/**
 * The system works the position out for itself from the last one it was
 * told, so it's only told again when ours is this far (seconds) from where
 * that would put it: after a seek, or a stall.
 */
const DRIFT_SECONDS = 2;

/** What the system is told. Times are in seconds. */
interface Playback {
  id: string;
  title: string;
  show: string;
  artwork?: string;
  /**
   * The cover as kept on the device (a subscribed show's), which a web view
   * can show where it won't fetch the one on the network.
   */
  artworkLocal?: string;
  playing: boolean;
  buffering: boolean;
  hasNext: boolean;
  position: number;
  duration: number;
  speed: number;
}

type Action = "play" | "pause" | "back" | "forward" | "next" | "seek";

interface PlaybackPlugin {
  update(state: Playback): Promise<void>;
  clear(): Promise<void>;
  addListener(
    event: "action",
    listener: (event: { action: Action; position: number }) => void,
  ): Promise<PluginListenerHandle>;
}

function perform(action: Action, position = 0): void {
  switch (action) {
    case "play":
      if (!playing.value) togglePlay();
      break;
    case "pause":
      if (playing.value) togglePlay();
      break;
    case "back":
      skip(-BACK_SECONDS);
      break;
    case "forward":
      skip(FORWARD_SECONDS);
      break;
    case "next":
      playNext();
      break;
    case "seek":
      seek(position);
      break;
  }
}

function current(): Playback | undefined {
  const e = nowPlaying.value;
  if (!e) return undefined;
  const show = findShow(e.showId);
  return {
    id: e.id,
    title: e.title,
    show: show?.name ?? "",
    artwork: show && artworkUrlFor(show, "large"),
    artworkLocal: show?.artworkLocal?.large,
    playing: playing.value,
    buffering: buffering.value,
    hasNext: !!upNext.value,
    position: e.progress * duration.value,
    duration: duration.value,
    speed: speed.value,
  };
}

/** Whether the system, last told `sent` at time `at` (ms), needs `next`. */
function changed(sent: Playback, at: number, next: Playback): boolean {
  const same = (Object.keys(next) as (keyof Playback)[]).every((key) =>
    key === "position" || sent[key] === next[key]
  );
  if (!same) return true;
  const advancing = sent.playing && !sent.buffering;
  const expected = sent.position +
    (advancing ? (Date.now() - at) / 1000 * sent.speed : 0);
  return Math.abs(next.position - expected) > DRIFT_SECONDS;
}

/** Calls `tell` with what's playing, whenever the system needs to hear it. */
function follow(tell: (state: Playback | undefined) => void): void {
  let sent: Playback | undefined;
  let at = 0;
  effect(() => {
    const next = current();
    if (!next && !sent) return;
    if (next && sent && !changed(sent, at, next)) return;
    sent = next;
    at = Date.now();
    tell(next);
  });
}

function startNative(): void {
  const plugin = registerPlugin<PlaybackPlugin>("Playback");
  void plugin.addListener(
    "action",
    ({ action, position }) => perform(action, position),
  );
  const failed = (err: unknown) => console.warn("Playback controls:", err);
  follow((state) => {
    (state ? plugin.update(state) : plugin.clear()).catch(failed);
  });
}

function startWeb(): void {
  const session = navigator.mediaSession;
  const handle = (
    type: MediaSessionAction,
    handler: MediaSessionActionHandler | null,
  ) => {
    try {
      session.setActionHandler(type, handler);
    } catch {
      // This browser doesn't have that control.
    }
  };
  handle("play", () => perform("play"));
  handle("pause", () => perform("pause"));
  handle("seekbackward", () => perform("back"));
  handle("seekforward", () => perform("forward"));
  handle("seekto", (d) => d.seekTime !== undefined && seek(d.seekTime));
  follow((state) => {
    if (!state) {
      session.metadata = null;
      session.playbackState = "none";
      return;
    }
    const cover = state.artworkLocal ?? state.artwork;
    if (
      session.metadata?.title !== state.title ||
      session.metadata.artwork[0]?.src !== cover
    ) {
      session.metadata = new MediaMetadata({
        title: state.title,
        artist: state.show,
        // The size is the one covers are asked for at; some systems want
        // one said before they'll show the image.
        artwork: cover ? [{ src: cover, sizes: "600x600" }] : [],
      });
    }
    session.playbackState = state.playing ? "playing" : "paused";
    handle("nexttrack", state.hasNext ? () => perform("next") : null);
    if (state.duration > 0) {
      session.setPositionState({
        duration: state.duration,
        position: Math.min(state.position, state.duration),
        playbackRate: state.speed,
      });
    }
  });
}

/** Starts keeping the system up to date with the player. */
export function startMediaSession(): void {
  // The Android app has its own plugin for this (PlaybackPlugin.java); the
  // iOS app's web view has the same Media Session as a browser.
  if (Capacitor.getPlatform() === "android") startNative();
  else if ("mediaSession" in navigator) startWeb();
}
