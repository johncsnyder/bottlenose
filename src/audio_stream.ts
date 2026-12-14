/**
 * Episode audio on the device: downloading a whole MP3 into the cache
 * (audio_cache.ts), and playing a downloaded one into an <audio> element
 * (Media Source Extensions) without the network.
 *
 * Nothing is downloaded by playing: an episode that isn't on the device is
 * streamed by the audio element itself (see player.ts). A file is fetched
 * here only when the user asks to download it, in order from the start, so
 * a download that stops partway carries on from there if it's tried again
 * (until the app next starts, when unfinished downloads are cleared).
 *
 * In a browser, downloading needs the audio host to allow cross-origin
 * range requests (the Android app has no such limit; see net.ts).
 *
 * Hosts that insert ads serve a different file (and size) per session, so
 * the cache belongs to one resolved URL. If that URL stops working and the
 * new one serves a different size, the episode's cache is dropped.
 *
 * Stretches of a file can be left out as it plays (`Cut`: the ads, when
 * they are skipped). A cut that playback is coming up to is never given to
 * the element: the audio stops at the cut's first frame and carries on from
 * the first frame after it, with the cut's length left empty between them
 * on the timeline. Playback runs out at the gap having played none of the
 * cut, and is put across it (`onCut`).
 */
import {
  cachedChunks,
  CHUNK_BYTES,
  dropEpisode,
  getChunk,
  putChunks,
  putFile,
} from "./audio_cache.ts";
import {
  downloadFile,
  filesBacked,
  readFile,
  removeFile,
} from "./audio_files.ts";
import { id3v2Size, parseMp3 } from "./mp3.ts";
import { fetchRange, fileSize } from "./net.ts";
import * as store from "./store.ts";

export { CHUNK_BYTES };
/** Buffer up to this far past the playback position. */
export const BUFFER_AHEAD_SECONDS = 5;
/** Chunks per request when downloading (2 MB). */
const BATCH_CHUNKS = 16;
/** Played audio kept in memory behind the position (the rest is on disk). */
const KEEP_BEHIND_SECONDS = 30;
/** Buffered audio this far past the current range is from an old seek. */
const STALE_AHEAD_SECONDS = 120;
const MIME = "audio/mpeg";
/** Two times this close are treated as the same point. */
const EPSILON = 0.3;
/** Playback this close to a cut (seconds) has reached it: under a frame. */
const AT_CUT = 0.02;
/** A full buffer is tried again this often (ms), and this many times. */
const FULL_RETRY_MS = 500;
const FULL_TRIES = 30;
/** The element's `readyState` when it has audio to play on with. */
const HAVE_FUTURE_DATA = 3;
/**
 * Playback waiting this long (ms) without moving, in audio that ends at a
 * cut, has run out there: however far short of it the element says it is.
 */
const STALLED_MS = 400;

/** What we need to know about a file to map times to bytes. */
interface AudioInfo {
  /** The file the chunks came from: the URL after redirects. */
  url: string;
  totalBytes: number;
  /** Byte offset of the first audio frame (after any ID3 tag). */
  audioStart: number;
  /** Seconds. */
  duration: number;
}

export interface StreamSource {
  /** Cache key. */
  id: string;
  url: string;
  /** Duration from the feed, used if the file doesn't tell us. */
  durationHint: number;
}

/**
 * A stretch of the file to leave out: its times (seconds), and its bytes,
 * from its first frame up to the first frame after it.
 */
export interface Cut {
  start: number;
  end: number;
  startByte: number;
  endByte: number;
}

export interface StreamEvents {
  /** Playback from the device can't continue (the caller should fall back). */
  onError(err: unknown): void;
  /** What to leave out, as things stand (asked whenever more is buffered). */
  cuts?(): readonly Cut[];
  /**
   * Playback has reached a cut, having played none of it, and waits there:
   * it should carry on from `end` (seconds), the cut's end.
   */
  onCut?(end: number): void;
}

const infoKey = (episodeId: string) => `audioInfo:${episodeId}`;

/**
 * What feeds audio to the element from memory: MediaSource, or on an iPhone
 * (which has none) its ManagedMediaSource, which does the same but may ask
 * for less to be held at once.
 */
const Source: typeof MediaSource | undefined =
  (globalThis as { MediaSource?: typeof MediaSource }).MediaSource ??
    (globalThis as { ManagedMediaSource?: typeof MediaSource })
      .ManagedMediaSource;
/** Whether it's the iPhone's kind, which has conditions (see `attach`). */
const managed = !("MediaSource" in globalThis);

export class ChunkStream {
  /** Made when the stream is attached: downloading needs none. */
  private ms!: MediaSource;
  private sb!: SourceBuffer;
  private audio!: HTMLAudioElement;
  private objectUrl = "";
  /** Next byte to append if appending continues where it left off. */
  private nextByte: number | undefined;
  /**
   * The cuts left out of what's buffered: each with the time its side of
   * the audio stops at (`from`), the near edge of the gap it left.
   */
  private gaps: { from: number; cut: Cut }[] = [];
  /** How many times running the buffer has been too full to add to. */
  private full = 0;
  /** The timer that tries a full buffer again. */
  private retry: ReturnType<typeof setTimeout> | undefined;
  /**
   * Where and when playback was found waiting, in audio that ends at a cut,
   * and the timer that looks again: still there then, it has run out at
   * the cut.
   */
  private stalled:
    | { at: number; since: number; timer: ReturnType<typeof setTimeout> }
    | undefined;
  /** Time where the last append ended. */
  private appendEnd = 0;
  /** Bumped on every seek, to drop work planned for the old position. */
  private generation = 0;
  private busy = false;
  /** Asked to look again while busy. */
  private again = false;
  private closed = false;
  private settled = false;
  private startAt = 0;

  private constructor(
    private readonly source: StreamSource,
    private info: AudioInfo,
    /** Chunks on the device, counted from the start of the file. */
    private downloaded: number,
    private readonly events: StreamEvents,
    /** Told how much of the file is on the device, 0..1, as it downloads. */
    private readonly onDownload: (fraction: number) => void = () => {},
  ) {}

  get duration(): number {
    return this.info.duration;
  }

  /**
   * Opens an episode that has been downloaded in full, to play it from the
   * device. Rejects if it isn't all there.
   */
  static async open(
    source: StreamSource,
    events: StreamEvents,
  ): Promise<ChunkStream> {
    if (!Source?.isTypeSupported(MIME)) {
      throw new Error("MediaSource MP3 playback isn't supported");
    }
    const saved = await store.get<AudioInfo>(infoKey(source.id));
    if (!saved?.url) throw new Error("Not downloaded");
    const have = await cachedChunks(source.id);
    const stream = new ChunkStream(source, saved, have, events);
    if (have < stream.chunkCount) throw new Error("Not downloaded in full");
    return stream;
  }

  /**
   * Downloads the whole file to the device, carrying on from what an earlier
   * download left. Reads the file's size and duration first (saved per
   * episode, so it can be played without the network).
   * `signal` stops it partway (it then rejects, as aborted).
   */
  static async download(
    source: StreamSource,
    onProgress: (fraction: number) => void,
    signal?: AbortSignal,
  ): Promise<void> {
    if (filesBacked) return downloadAsFile(source, onProgress, signal);
    const stream = await ChunkStream.begin(source, onProgress);
    await stream.fill(stream.chunkCount - 1, signal);
  }

  private static async begin(
    source: StreamSource,
    onProgress: (fraction: number) => void,
  ): Promise<ChunkStream> {
    const events = { onError() {} };
    const saved = await store.get<AudioInfo>(infoKey(source.id));
    const have = await cachedChunks(source.id).catch(() => 0);
    if (saved?.url && have > 0) {
      return new ChunkStream(source, saved, have, events, onProgress);
    }

    // Chunks without their file's details can't be trusted.
    await dropEpisode(source.id).catch(() => {});
    const first = await fetchRange(source.url, 0, CHUNK_BYTES - 1);
    const totalBytes = first.total ?? await fileSize(first.url);
    const stream = new ChunkStream(
      source,
      { url: first.url, totalBytes, audioStart: 0, duration: 0 },
      0,
      events,
      onProgress,
    );
    try {
      await stream.keep(first.data);
      const head = new Uint8Array(first.data);
      const audioStart = id3v2Size(head);
      if (audioStart >= totalBytes) throw new Error("No audio after ID3 tag");
      // A large tag (embedded artwork) can push the first frame past chunk 0.
      const at = Math.floor(audioStart / CHUNK_BYTES);
      await stream.fill(at);
      const frameChunk = at === 0
        ? head
        : new Uint8Array((await getChunk(source.id, at))!);
      const mp3 = parseMp3(
        frameChunk,
        audioStart - at * CHUNK_BYTES,
        totalBytes - audioStart,
      );
      if (!mp3) throw new Error("Not an MP3 file");
      const duration = mp3.duration > 0 ? mp3.duration : source.durationHint;
      if (!(duration > 0)) throw new Error("Unknown duration");
      stream.info = { ...stream.info, audioStart, duration };
      await store.set(infoKey(source.id), stream.info);
      return stream;
    } catch (err) {
      await dropEpisode(source.id).catch(() => {});
      throw err;
    }
  }

  /** Connects to `audio` and starts buffering at `startAt` seconds. */
  async attach(audio: HTMLAudioElement, startAt: number): Promise<void> {
    this.audio = audio;
    this.startAt = startAt;
    this.ms = new Source!();
    // The iPhone's kind only opens if the element can't be sent to another
    // device to play (AirPlay), which couldn't be fed from here.
    if (managed) audio.disableRemotePlayback = true;
    this.objectUrl = URL.createObjectURL(this.ms);
    audio.src = this.objectUrl;
    await new Promise((resolve) =>
      this.ms.addEventListener("sourceopen", resolve, { once: true })
    );
    if (this.closed) return;
    this.sb = this.ms.addSourceBuffer(MIME);
    this.ms.duration = this.info.duration;
    audio.addEventListener("timeupdate", this.pump);
    audio.addEventListener("waiting", this.pump);
    // Resumed at a cut: nothing else says so (it was already waiting).
    audio.addEventListener("play", this.pump);
    audio.addEventListener("seeking", this.onSeeking);
    this.pump();
  }

  /** Moves the starting position, before playback has begun. */
  setStart(seconds: number): void {
    this.startAt = seconds;
    this.onSeeking();
  }

  /** Call once the element's position has been set to the start position. */
  settle(): void {
    this.settled = true;
    this.onSeeking();
  }

  close(): void {
    this.closed = true;
    this.forgetStall();
    clearTimeout(this.retry);
    this.audio?.removeEventListener("timeupdate", this.pump);
    this.audio?.removeEventListener("waiting", this.pump);
    this.audio?.removeEventListener("play", this.pump);
    this.audio?.removeEventListener("seeking", this.onSeeking);
    if (this.objectUrl) URL.revokeObjectURL(this.objectUrl);
    if (managed && this.audio) this.audio.disableRemotePlayback = false;
  }

  private onSeeking = (): void => {
    this.generation++;
    this.pump();
  };

  /** Runs steps until enough is buffered. One runs at a time. */
  private pump = async (): Promise<void> => {
    if (this.closed || !this.sb) return;
    // Asked while at it (playback has run out, say): looked at again after.
    if (this.busy) {
      this.again = true;
      return;
    }
    this.busy = true;
    try {
      do {
        this.again = false;
        while (!this.closed && await this.step());
      } while (this.again && !this.closed);
    } catch (err) {
      if (!this.closed) this.events.onError(err);
    } finally {
      this.busy = false;
    }
  };

  /** How things stand, in a line: for the log, when playback is stuck. */
  describe(): string {
    const b = this.sb?.buffered;
    const held = b
      ? Array.from(
        { length: b.length },
        (_, i) => `${b.start(i).toFixed(1)}-${b.end(i).toFixed(1)}`,
      )
      : [];
    return `at ${this.position().toFixed(2)}s, holding ${
      held.join(", ") || "nothing"
    }; ${this.busy ? "busy" : "idle"}, full ${this.full}, next byte ${
      this.nextByte ?? "none"
    }, last append ended ${this.appendEnd.toFixed(2)}, gaps ${
      this.gaps.map((g) => `${g.from.toFixed(2)}>${g.cut.end.toFixed(2)}`).join(
        " ",
      ) || "none"
    }, ready ${this.audio?.readyState}, seeking ${this.audio?.seeking}, source ${this.ms?.readyState}`;
  }

  /** The buffer is full, and being waited on: not stuck, for now. */
  get waitingForRoom(): boolean {
    return this.full > 0;
  }

  /** The element's position isn't meaningful until the initial seek. */
  private position(): number {
    return this.settled ? this.audio.currentTime : this.startAt;
  }

  private get chunkCount(): number {
    return Math.ceil(this.info.totalBytes / CHUNK_BYTES);
  }

  private timeAt(byte: number): number {
    const { audioStart, totalBytes, duration } = this.info;
    return Math.max(0, byte - audioStart) / (totalBytes - audioStart) *
      duration;
  }

  private chunkAt(time: number): number {
    const { audioStart, totalBytes, duration } = this.info;
    const byte = audioStart + time / duration * (totalBytes - audioStart);
    return Math.floor(Math.min(byte, totalBytes - 1) / CHUNK_BYTES);
  }

  /** The buffered range containing `time`, if any. */
  private rangeAt(time: number): { start: number; end: number } | undefined {
    const b = this.sb.buffered;
    for (let i = 0; i < b.length; i++) {
      if (b.start(i) - EPSILON <= time && time <= b.end(i) + EPSILON) {
        return { start: b.start(i), end: b.end(i) };
      }
    }
    return undefined;
  }

  private forgetStall(): void {
    clearTimeout(this.stalled?.timer);
    this.stalled = undefined;
  }

  /** The gap whose near edge is at `time`, if a cut was left out there. */
  private gapAt(time: number): { from: number; cut: Cut } | undefined {
    return this.gaps.find((g) => Math.abs(time - g.from) < EPSILON);
  }

  /** Does one thing towards a full buffer. False when there's nothing to do. */
  private async step(): Promise<boolean> {
    const { sb } = this;
    const t = this.position();
    const b = sb.buffered;
    const cuts = this.events.cuts?.() ?? [];
    // A gap whose cut is no longer wanted is filled in like any other.
    this.gaps = this.gaps.filter((g) =>
      cuts.some((c) =>
        c.startByte === g.cut.startByte && c.endByte === g.cut.endByte
      )
    );

    // Free memory: audio well behind us, and leftovers from earlier seeks.
    if (b.length && b.start(0) < t - 2 * KEEP_BEHIND_SECONDS) {
      await this.update(() => sb.remove(0, t - KEEP_BEHIND_SECONDS));
      return true;
    }
    const current = this.rangeAt(t);
    let end = current?.end ?? t;

    // Playback has run out at a cut (or is within a frame of it): across.
    // The element may stop short of the audio's end by however far behind
    // its output runs (a little; more through some speakers and headphones),
    // so one found waiting anywhere in the audio before a cut, and still
    // waiting at the same place a moment later, has run out there too.
    const here = this.gapAt(end);
    const waiting = !!here && this.settled && !this.audio.seeking &&
      this.audio.readyState < HAVE_FUTURE_DATA;
    const stalledFor = waiting && this.stalled?.at === t
      ? performance.now() - this.stalled.since
      : 0;
    if (
      here && this.settled && !this.audio.seeking &&
      (t >= here.from - AT_CUT ||
        (waiting && (t >= here.from - EPSILON || stalledFor >= STALLED_MS)))
    ) {
      this.forgetStall();
      this.events.onCut?.(here.cut.end);
    } else if (waiting && !this.audio.paused) {
      // Looked at again once it has waited long enough, if it's still here.
      if (this.stalled?.at !== t) {
        this.forgetStall();
        this.stalled = {
          at: t,
          since: performance.now(),
          timer: setTimeout(this.pump, STALLED_MS + 20),
        };
      }
    } else this.forgetStall();

    // What's buffered carries on past a cut: on its far side, where the
    // audio after it is (or is to go, `resume`). The cut's own length isn't
    // audio buffered ahead.
    let cutOut = 0;
    let resume: Cut | undefined;
    for (let gap = here; gap; gap = resume ? undefined : this.gapAt(end)) {
      cutOut += gap.cut.end - end;
      const after = this.rangeAt(gap.cut.end);
      resume = after && after.end > gap.cut.end ? undefined : gap.cut;
      end = resume ? gap.cut.end : after!.end;
    }

    if (b.length && b.start(b.length - 1) > end + STALE_AHEAD_SECONDS) {
      await this.update(() => sb.remove(b.start(b.length - 1), Infinity));
      return true;
    }

    if (end - t - cutOut >= BUFFER_AHEAD_SECONDS) return false;
    // A cut that runs to the end of the file: nothing more to give. The
    // stream isn't ended, which would shorten it to where the cut began.
    if (resume && resume.end >= this.info.duration - EPSILON) return false;

    const generation = this.generation;
    const continuing = !resume && this.nextByte !== undefined &&
      Math.abs(end - this.appendEnd) < EPSILON;
    // Where to append from: on from the last, or after a cut at its exact
    // end, or (a seek) at the start of the chunk the time falls in.
    const byte = continuing
      ? this.nextByte!
      : resume
      ? resume.endByte
      : this.chunkAt(end) * CHUNK_BYTES;
    const index = Math.floor(byte / CHUNK_BYTES);
    if (
      index >= this.chunkCount || byte >= this.info.totalBytes ||
      end >= this.info.duration - EPSILON
    ) {
      if (this.ms.readyState === "open") this.ms.endOfStream();
      return false;
    }

    const wanted = () => !this.closed && generation === this.generation;
    const chunk = await getChunk(this.source.id, index);
    // Gone if the cache made room for other episodes, or it was removed.
    if (!chunk) throw new Error("Downloaded audio is missing");
    if (!wanted()) return !this.closed;

    // A cut that begins in what's to be appended, and that playback is
    // coming up to (not one it was put into the middle of): only the audio
    // before it is given.
    const chunkStart = index * CHUNK_BYTES;
    const cut = cuts.find((c) =>
      c.startByte >= byte && c.startByte < chunkStart + chunk.byteLength &&
      c.endByte > c.startByte && c.start > t + EPSILON
    );
    const from = byte - chunkStart;
    const to = cut ? cut.startByte - chunkStart : chunk.byteLength;
    const noteGap = (at: number) => {
      this.gaps = this.gaps.filter((g) => g.cut.startByte !== cut!.startByte);
      this.gaps.push({ from: at, cut: cut! });
    };
    if (to <= from) {
      // The cut begins right where the audio so far ends.
      noteGap(end);
      return true;
    }
    const data = from === 0 && to === chunk.byteLength
      ? chunk
      : chunk.slice(from, to);

    let probe = this.appendEnd;
    if (!continuing) {
      // Start a new run of audio at its time. MP3 has no timestamps of its
      // own, so we place it; the decoder resyncs to the next frame (after a
      // cut, the run begins with one).
      const offset = resume ? resume.end : this.timeAt(byte);
      if (this.ms.readyState !== "open") {
        // Setting the offset reopens an ended stream, even when it then
        // throws because a frame is half-parsed; abort() needs it open.
        try {
          sb.timestampOffset = offset;
        } catch { /* reopened; set for real below */ }
      }
      sb.abort(); // drop any half-parsed frame from the previous run
      sb.timestampOffset = offset;
      probe = offset + 0.1;
    }
    // Full: nothing more for now. It's tried again from where things stand.
    if (!await this.append(data)) return false;
    const appended = this.rangeAt(probe);
    if (!appended) throw new Error("Appended audio wasn't decodable");
    this.nextByte = chunkStart + to;
    this.appendEnd = appended.end;
    if (cut) noteGap(appended.end);
    return true;
  }

  /**
   * Appends, making room once if the browser's buffer is full. False if it
   * is still full after that: nothing was appended, and it's to be tried
   * again shortly (`full`).
   */
  private async append(data: ArrayBuffer): Promise<boolean> {
    const full = (err: unknown) => {
      if ((err as DOMException)?.name !== "QuotaExceededError") throw err;
    };
    try {
      await this.update(() => this.sb.appendBuffer(data));
      this.full = 0;
      return true;
    } catch (err) {
      full(err);
    }
    const t = this.position();
    try {
      await this.update(() => this.sb.remove(0, Math.max(0.1, t - 5)));
      await this.update(() => this.sb.appendBuffer(data));
      this.full = 0;
      return true;
    } catch (err) {
      full(err);
    }
    // The browser gives a buffer less room while the device is short of
    // memory, down to none: that passes. So it's waited out, for a while,
    // before the download is given up on for playing.
    this.full++;
    const b = this.sb.buffered;
    const held = Array.from(
      { length: b.length },
      (_, i) => `${b.start(i).toFixed(1)}-${b.end(i).toFixed(1)}`,
    );
    console.info(
      `Audio buffer full (try ${this.full}) at ${t.toFixed(1)}s, holding ${
        held.join(", ") || "nothing"
      }, adding ${data.byteLength} bytes`,
    );
    if (this.full > FULL_TRIES) {
      throw new DOMException(
        "The audio buffer stayed full",
        "QuotaExceededError",
      );
    }
    clearTimeout(this.retry);
    this.retry = setTimeout(this.pump, FULL_RETRY_MS);
    return false;
  }

  /** Runs a SourceBuffer operation and waits for it to finish. */
  private update(operation: () => void): Promise<void> {
    return new Promise((resolve, reject) => {
      const { sb } = this;
      const finish = (err?: unknown) => {
        sb.removeEventListener("updateend", onEnd);
        sb.removeEventListener("error", onFail);
        err ? reject(err) : resolve();
      };
      const onEnd = () => finish();
      const onFail = () => finish(new Error("SourceBuffer error"));
      sb.addEventListener("updateend", onEnd);
      sb.addEventListener("error", onFail);
      try {
        operation();
      } catch (err) {
        finish(err);
      }
    });
  }

  /** Downloads, in order, until chunk `index` is on the device. */
  private async fill(index: number, signal?: AbortSignal): Promise<void> {
    while (this.downloaded <= index) {
      // Stopped between requests (each is a couple of megabytes).
      signal?.throwIfAborted();
      const first = this.downloaded;
      const last = Math.min(index + 1, first + BATCH_CHUNKS, this.chunkCount) -
        1;
      const start = first * CHUNK_BYTES;
      const end = Math.min((last + 1) * CHUNK_BYTES, this.info.totalBytes) - 1;
      const data = await this.request(start, end);
      if (data.byteLength !== end - start + 1) {
        throw new Error("The server returned the wrong amount of audio");
      }
      await this.keep(data);
    }
  }

  /** Caches downloaded bytes that follow on from what's already cached. */
  private async keep(data: ArrayBuffer): Promise<void> {
    const chunks: ArrayBuffer[] = [];
    for (let at = 0; at < data.byteLength; at += CHUNK_BYTES) {
      chunks.push(data.slice(at, at + CHUNK_BYTES));
    }
    const complete = this.downloaded + chunks.length >= this.chunkCount;
    this.downloaded = await putChunks(
      this.source.id,
      this.downloaded,
      chunks,
      complete,
    );
    this.reportDownload();
  }

  private reportDownload(): void {
    const bytes = this.downloaded * CHUNK_BYTES;
    this.onDownload(Math.min(1, bytes / this.info.totalBytes));
  }

  /** Fetches a byte range of the file the cache was started from. */
  private async request(start: number, end: number): Promise<ArrayBuffer> {
    try {
      return (await fetchRange(this.info.url, start, end)).data;
    } catch {
      // The resolved URL may have expired; go through the redirects again.
    }
    const res = await fetchRange(this.source.url, start, end);
    if (res.url !== this.info.url) {
      // A new session: make sure it's still the file our chunks came from.
      const size = res.total ?? await fileSize(res.url);
      if (size !== this.info.totalBytes) {
        await dropEpisode(this.source.id).catch(() => {});
        await store.del(infoKey(this.source.id));
        throw new Error("The audio file changed; its cache was cleared");
      }
      this.info = { ...this.info, url: res.url };
      void store.set(infoKey(this.source.id), this.info);
    }
    return res.data;
  }
}

/**
 * Downloads an episode's whole file to the device as a file (audio_files.ts:
 * the Android app), reads its size and duration from it, and hands it to
 * the cache to be played from. Not carried on from an earlier try: it
 * starts from nothing each time.
 */
async function downloadAsFile(
  source: StreamSource,
  onProgress: (fraction: number) => void,
  signal?: AbortSignal,
): Promise<void> {
  const { uri, size } = await downloadFile(
    source.url,
    source.id,
    onProgress,
    signal,
  );
  try {
    const chunk = async (index: number) =>
      new Uint8Array(await readFile(uri, index * CHUNK_BYTES, CHUNK_BYTES));
    const head = await chunk(0);
    const audioStart = id3v2Size(head);
    if (audioStart >= size) throw new Error("No audio after ID3 tag");
    // A large tag (embedded artwork) can push the first frame past chunk 0.
    const at = Math.floor(audioStart / CHUNK_BYTES);
    const mp3 = parseMp3(
      at === 0 ? head : await chunk(at),
      audioStart - at * CHUNK_BYTES,
      size - audioStart,
    );
    if (!mp3) throw new Error("Not an MP3 file");
    const duration = mp3.duration > 0 ? mp3.duration : source.durationHint;
    if (!(duration > 0)) throw new Error("Unknown duration");
    const info: AudioInfo = {
      url: source.url,
      totalBytes: size,
      audioStart,
      duration,
    };
    await store.set(infoKey(source.id), info);
    await putFile(source.id, uri, size);
  } catch (err) {
    await removeFile(uri);
    throw err;
  }
}
