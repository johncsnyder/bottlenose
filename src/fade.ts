/**
 * Short linear fades for starting and stopping audio. Cutting a waveform off
 * mid-swing (or starting it there) makes an audible click; ramping the volume
 * over a few milliseconds avoids it without being noticeable.
 */

/** Length of the fade in and the fade out. */
export const FADE_SECONDS = 0.01;

/** Slack for the audio thread to pick up and finish a scheduled ramp. */
const RAMP_MARGIN_SECONDS = 0.005;

const sleep = (seconds: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, seconds * 1000));

export interface Fader {
  /** Sets the volume to zero at once (before starting playback). */
  silence(): void;
  /** Ramps up to full volume. */
  fadeIn(): Promise<void>;
  /** Ramps down to silence; resolves when it's safe to pause. */
  fadeOut(): Promise<void>;
}

/**
 * Fades with a Web Audio gain node: an exact, sample-accurate ramp. Only for
 * audio the page may read (same-origin or CORS): Web Audio outputs silence
 * for anything else. The element plays through the node from the first use.
 */
export function gainFader(audio: HTMLAudioElement): Fader {
  let ctx: AudioContext | undefined;
  let gain: GainNode | undefined;
  const node = (): { ctx: AudioContext; gain: GainNode } => {
    if (!ctx || !gain) {
      ctx = new AudioContext({ latencyHint: "playback" });
      gain = ctx.createGain();
      ctx.createMediaElementSource(audio).connect(gain).connect(
        ctx.destination,
      );
    }
    // Contexts start suspended until the user has interacted with the page.
    if (ctx.state === "suspended") void ctx.resume();
    return { ctx, gain };
  };
  const rampTo = (value: number): Promise<void> => {
    const { ctx, gain } = node();
    const now = ctx.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(gain.gain.value, now);
    gain.gain.linearRampToValueAtTime(value, now + FADE_SECONDS);
    // The ramp starts on the next audio block (~3 ms), so allow for that.
    // No need to wait for it to reach the speakers: pausing the element
    // stops what goes into the gain node, and the faded tail still plays.
    return sleep(FADE_SECONDS + RAMP_MARGIN_SECONDS);
  };
  return {
    silence() {
      const { ctx, gain } = node();
      gain.gain.cancelScheduledValues(ctx.currentTime);
      gain.gain.setValueAtTime(0, ctx.currentTime);
    },
    fadeIn: () => rampTo(1),
    fadeOut: () => rampTo(0),
  };
}

/**
 * Fades by stepping the element's volume on a timer. Coarser than a gain
 * node (a few steps in 10 ms), but works for audio the page can't read.
 */
export function volumeFader(audio: HTMLAudioElement): Fader {
  /** Bumped by each fade, so a newer one replaces an older one. */
  let current = 0;
  const rampTo = (value: number): Promise<void> => {
    const id = ++current;
    const from = audio.volume;
    const start = performance.now();
    return new Promise((resolve) => {
      const step = () => {
        if (id !== current) return resolve();
        const done = Math.min(
          1,
          (performance.now() - start) / (FADE_SECONDS * 1000),
        );
        audio.volume = from + (value - from) * done;
        if (done < 1) setTimeout(step, 1);
        else resolve();
      };
      step();
    });
  };
  return {
    silence() {
      current++;
      audio.volume = 0;
    },
    fadeIn: () => rampTo(1),
    fadeOut: () => rampTo(0),
  };
}
