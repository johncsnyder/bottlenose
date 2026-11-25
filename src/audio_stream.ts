/**
 * Streams an MP3 into an <audio> element in fixed-size byte-range chunks
 * (Media Source Extensions), keeping only BUFFER_AHEAD_SECONDS buffered past
 * the playback position. Chunks come from the on-device cache when present,
 * otherwise from the network (and are then cached).
 *
 * Needs the audio host to allow cross-origin range requests; `prepare`
 * rejects when it doesn't (or the file isn't MP3), and `onError` fires if a
 * request fails later, so the caller can fall back to giving the element the
 * URL directly.
 *
 * Hosts that insert ads serve a different file (and size) per session, so
 * cached chunks belong to one resolved URL. If that URL stops working and
 * the new one serves a different size, the episode's cache is dropped.
 */
import { dropEpisode, getChunk, putChunk } from "./audio_cache.ts";
import { id3v2Size, parseMp3 } from "./mp3.ts";
import * as store from "./store.ts";

export const CHUNK_BYTES = 128 * 1024;
/** Fetch more once less than this is buffered ahead of the position. */
export const BUFFER_AHEAD_SECONDS = 5;
/** Played audio kept in memory behind the position (the rest is on disk). */
const KEEP_BEHIND_SECONDS = 30;
/** Buffered audio this far past the current range is from an old seek. */
const STALE_AHEAD_SECONDS = 120;
const MIME = "audio/mpeg";
/** Two times this close are treated as the same point. */
const EPSILON = 0.3;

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

export class ChunkStream {
  private readonly ms = new MediaSource();
  private sb!: SourceBuffer;
  private audio!: HTMLAudioElement;
  private objectUrl = "";
  /** Where redirects ended up, so later chunks skip the redirect chain. */
  private finalUrl: string | undefined;
  /** Next chunk to append if appending continues where it left off. */
  private next: number | undefined;
  /** Time where the last append ended. */
  private appendEnd = 0;
  /** Bumped on every seek, to drop work planned for the old position. */
  private generation = 0;
  private busy = false;
  private closed = false;
  private settled = false;
  private startAt = 0;

  private constructor(
    private readonly source: StreamSource,
    private readonly info: AudioInfo,
    private readonly onError: (err: unknown) => void,
  ) {}

  get duration(): number {
    return this.info.duration;
  }

  /**
   * Checks the file can be streamed in chunks and reads its size and
   * duration (cached per episode, so later plays can start offline).
   */
  static async prepare(
    source: StreamSource,
    onError: (err: unknown) => void,
  ): Promise<ChunkStream> {
    if (!("MediaSource" in globalThis) || !MediaSource.isTypeSupported(MIME)) {
      throw new Error("MediaSource MP3 playback isn't supported");
    }
    const saved = await store.get<AudioInfo>(infoKey(source.id));
    if (saved?.url) {
      const stream = new ChunkStream(source, saved, onError);
      stream.finalUrl = saved.url;
      return stream;
    }

    // Chunks without their file's details can't be trusted.
    await dropEpisode(source.id).catch(() => {});
    const probe = new ChunkStream(
      source,
      { url: "", totalBytes: Infinity, audioStart: 0, duration: 0 },
      onError,
    );
    const first = new Uint8Array(await probe.chunk(0));
    const url = probe.finalUrl ?? source.url;
    const totalBytes = await fileSize(url);

    const audioStart = id3v2Size(first);
    if (audioStart >= totalBytes) throw new Error("No audio after ID3 tag");
    // A large tag (embedded artwork) can push the first frame past chunk 0.
    const at = Math.floor(audioStart / CHUNK_BYTES);
    const sized = new ChunkStream(
      source,
      { url, totalBytes, audioStart, duration: 0 },
      onError,
    );
    sized.finalUrl = url;
    const frameChunk = at === 0 ? first : new Uint8Array(await sized.chunk(at));
    const mp3 = parseMp3(
      frameChunk,
      audioStart - at * CHUNK_BYTES,
      totalBytes - audioStart,
    );
    if (!mp3) throw new Error("Not an MP3 file");
    const duration = mp3.duration > 0 ? mp3.duration : source.durationHint;
    if (!(duration > 0)) throw new Error("Unknown duration");

    const info = { url, totalBytes, audioStart, duration };
    void store.set(infoKey(source.id), info);
    const stream = new ChunkStream(source, info, onError);
    stream.finalUrl = url;
    return stream;
  }

  /** Connects to `audio` and starts buffering at `startAt` seconds. */
  async attach(audio: HTMLAudioElement, startAt: number): Promise<void> {
    this.audio = audio;
    this.startAt = startAt;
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
    this.audio?.removeEventListener("timeupdate", this.pump);
    this.audio?.removeEventListener("waiting", this.pump);
    this.audio?.removeEventListener("seeking", this.onSeeking);
    if (this.objectUrl) URL.revokeObjectURL(this.objectUrl);
  }

  private onSeeking = (): void => {
    this.generation++;
    this.pump();
  };

  /** Runs steps until enough is buffered. One runs at a time. */
  private pump = async (): Promise<void> => {
    if (this.busy || this.closed || !this.sb) return;
    this.busy = true;
    try {
      while (!this.closed && await this.step());
    } catch (err) {
      if (!this.closed) this.onError(err);
    } finally {
      this.busy = false;
    }
  };

  /** The element's position isn't meaningful until the initial seek. */
  private position(): number {
    return this.settled ? this.audio.currentTime : this.startAt;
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

  /** Does one thing towards a full buffer. False when there's nothing to do. */
  private async step(): Promise<boolean> {
    const { sb } = this;
    const t = this.position();
    const b = sb.buffered;

    // Free memory: audio well behind us, and leftovers from earlier seeks.
    if (b.length && b.start(0) < t - 2 * KEEP_BEHIND_SECONDS) {
      await this.update(() => sb.remove(0, t - KEEP_BEHIND_SECONDS));
      return true;
    }
    const current = this.rangeAt(t);
    const end = current?.end ?? t;
    if (b.length && b.start(b.length - 1) > end + STALE_AHEAD_SECONDS) {
      await this.update(() => sb.remove(b.start(b.length - 1), Infinity));
      return true;
    }

    if (end - t >= BUFFER_AHEAD_SECONDS) return false;

    const generation = this.generation;
    const chunks = Math.ceil(this.info.totalBytes / CHUNK_BYTES);
    const continuing = this.next !== undefined &&
      Math.abs(end - this.appendEnd) < EPSILON;
    const index = continuing ? this.next! : this.chunkAt(end);
    if (index >= chunks || end >= this.info.duration - EPSILON) {
      if (this.ms.readyState === "open") this.ms.endOfStream();
      return false;
    }

    const data = await this.chunk(index);
    // A seek while loading changes what's needed (the chunk is cached now).
    if (this.closed || generation !== this.generation) return !this.closed;

    let probe = this.appendEnd;
    if (!continuing) {
      // Start a new run of audio at this chunk's time. MP3 has no timestamps
      // of its own, so we place it; the decoder resyncs to the next frame.
      const offset = this.timeAt(index * CHUNK_BYTES);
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
    await this.append(data);
    const appended = this.rangeAt(probe);
    if (!appended) throw new Error("Appended audio wasn't decodable");
    this.next = index + 1;
    this.appendEnd = appended.end;
    return true;
  }

  /** Appends, making room once if the browser's buffer is full. */
  private async append(data: ArrayBuffer): Promise<void> {
    try {
      await this.update(() => this.sb.appendBuffer(data));
    } catch (err) {
      if ((err as DOMException)?.name !== "QuotaExceededError") throw err;
      const t = this.position();
      await this.update(() => this.sb.remove(0, Math.max(0.1, t - 5)));
      await this.update(() => this.sb.appendBuffer(data));
    }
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

  /** A chunk's bytes, from the cache or the network. */
  private async chunk(index: number): Promise<ArrayBuffer> {
    const cached = await getChunk(this.source.id, index).catch(() => undefined);
    if (cached) return cached;
    const start = index * CHUNK_BYTES;
    const end = Math.min(start + CHUNK_BYTES, this.info.totalBytes) - 1;
    const data = await this.fetchRange(start, end);
    // Caching is best-effort (storage may be full or unavailable).
    putChunk(this.source.id, index, data).catch((err) =>
      console.warn("Couldn't cache audio chunk", err)
    );
    return data;
  }

  private async fetchRange(start: number, end: number): Promise<ArrayBuffer> {
    const attempt = async (url: string) => {
      const res = await fetch(url, {
        headers: { Range: `bytes=${start}-${end}` },
      });
      if (res.status !== 206) {
        throw new Error(`Range request returned ${res.status}`);
      }
      this.finalUrl = res.url;
      return res.arrayBuffer();
    };
    const known = this.finalUrl;
    if (known) {
      try {
        return await attempt(known);
      } catch {
        // The resolved URL may have expired; go through the redirects again.
      }
    }
    const data = await attempt(this.source.url);
    const { totalBytes } = this.info;
    if (known && this.finalUrl !== known && Number.isFinite(totalBytes)) {
      // A new session: make sure it's still the file our chunks came from.
      if (await fileSize(this.finalUrl!) !== totalBytes) {
        await dropEpisode(this.source.id).catch(() => {});
        await store.del(infoKey(this.source.id));
        throw new Error("The audio file changed; its cache was cleared");
      }
      void store.set(infoKey(this.source.id), {
        ...this.info,
        url: this.finalUrl,
      });
    }
    return data;
  }
}

const infoKey = (episodeId: string) => `audioInfo:${episodeId}`;

/** A file's size in bytes, from a HEAD request. */
async function fileSize(url: string): Promise<number> {
  const head = await fetch(url, { method: "HEAD" });
  const size = Number(head.headers.get("content-length"));
  if (!head.ok || !(size > 0)) throw new Error("Unknown file size");
  return size;
}
