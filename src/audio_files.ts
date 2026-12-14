/**
 * Episode audio kept as files, in the Android app: downloaded by native
 * code straight to the device's storage, and read back through the web
 * view's own server for local files.
 *
 * The other way (audio_cache.ts: chunks in IndexedDB, each fetched through
 * the bridge to native code as text) holds up the thread that draws the app
 * for a tenth of a second or so with every couple of megabytes. Here none
 * of the audio crosses the bridge.
 *
 * The downloading is the app's own native code (DownloadPlugin.java), which
 * can be stopped, and carries a download on from where an earlier try at it
 * got to, if the host will send the rest of the same file.
 *
 * Not yet in the iOS app, whose web view serves local files by other
 * means: reading them this way hasn't been tried there.
 */
import { Capacitor, registerPlugin } from "@capacitor/core";
import type { PluginListenerHandle } from "@capacitor/core";
import { Directory, Filesystem } from "@capacitor/filesystem";

/** The native downloader (DownloadPlugin.java). */
interface DownloadPlugin {
  /**
   * Downloads `url` to the file at `path`. Resolves as `cancelled` if it's
   * stopped (which isn't a failure, to be logged as one). A failure leaves
   * what it had to be carried on from by the next try.
   */
  start(
    options: { id: string; url: string; path: string },
  ): Promise<{ size: number; resumedFrom: number; cancelled?: boolean }>;
  /** Stops the download under `id`, and removes what it had fetched. */
  cancel(options: { id: string; keep?: boolean }): Promise<void>;
  addListener(
    event: "progress",
    listener: (p: { id: string; bytes: number; total: number }) => void,
  ): Promise<PluginListenerHandle>;
}

/** Audio is kept as files here (and in IndexedDB everywhere else). */
export const filesBacked = Capacitor.getPlatform() === "android";

/** Where the files are: out of the user's sight, and not backed up. */
const DIRECTORY = Directory.Library;
const FOLDER = "audio";

/** What to tell of each download under way, by its episode's id. */
const watchers = new Map<string, (fraction: number) => void>();
let downloader: DownloadPlugin | undefined;
let listening: Promise<unknown> | undefined;

/**
 * The native downloader, and word of when it's being heard from (it is
 * listened to once it's first used). Not handed back as a promise's value:
 * a plugin answers to any name, `then` included, and would be waited on as
 * if it were a promise itself, for good.
 */
function native(): { plugin: DownloadPlugin; heard: Promise<unknown> } {
  const plugin = downloader ??= registerPlugin<DownloadPlugin>("Download");
  const heard = listening ??= plugin.addListener("progress", (p) => {
    if (p.total > 0) watchers.get(p.id)?.(Math.min(1, p.bytes / p.total));
  });
  return { plugin, heard };
}

/**
 * The files there are, by name; none if the folder isn't there yet. (Asked
 * of the folder above, which always is: native code logs whatever fails as
 * an error, and a folder or file that isn't there yet is no error.)
 */
async function listFiles(): Promise<{ name: string; uri: string }[]> {
  const above = await Filesystem.readdir({ directory: DIRECTORY, path: "" });
  if (!above.files.some((f) => f.name === FOLDER)) return [];
  return (await Filesystem.readdir({ directory: DIRECTORY, path: FOLDER }))
    .files;
}

let folderMade = false;

/** Makes the folder the files go in, the first time one is to. */
async function makeFolder(): Promise<void> {
  if (folderMade) return;
  const above = await Filesystem.readdir({ directory: DIRECTORY, path: "" });
  if (!above.files.some((f) => f.name === FOLDER)) {
    await Filesystem.mkdir({ directory: DIRECTORY, path: FOLDER });
  }
  folderMade = true;
}

/** A read of part of a file that takes longer than this has failed (ms). */
const READ_TIMEOUT_MS = 8000;

/** A name for an episode's file: its id may hold anything, a name may not. */
async function fileName(episodeId: string): Promise<string> {
  const digest = new Uint8Array(
    await crypto.subtle.digest("SHA-1", new TextEncoder().encode(episodeId)),
  );
  return [...digest].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Downloads a file to the device, whole. Returns where it is (to read it
 * from, and to remove it by) and how big. `signal` stops it: the request
 * ends, what it had fetched is removed, and this rejects as aborted. One
 * that fails keeps what it had, and the next try carries on from there.
 */
export async function downloadFile(
  url: string,
  episodeId: string,
  onProgress: (fraction: number) => void,
  signal?: AbortSignal,
): Promise<{ uri: string; size: number }> {
  signal?.throwIfAborted();
  await makeFolder();
  const { uri } = await Filesystem.getUri({
    directory: DIRECTORY,
    path: `${FOLDER}/${await fileName(episodeId)}.mp3`,
  });
  const { plugin, heard } = native();
  await heard;
  const stop = () => void plugin.cancel({ id: episodeId });
  signal?.addEventListener("abort", stop, { once: true });
  watchers.set(episodeId, onProgress);
  try {
    const { size, resumedFrom, cancelled } = await plugin.start({
      id: episodeId,
      url,
      path: uri,
    });
    if (cancelled) throw new DOMException("Download cancelled", "AbortError");
    if (resumedFrom > 0) {
      console.info(`Download carried on from ${resumedFrom} of ${size} bytes`);
    }
    return { uri, size };
  } finally {
    watchers.delete(episodeId);
    signal?.removeEventListener("abort", stop);
  }
}

/**
 * Reads up to `length` bytes of a file from `start`: fewer at its end.
 *
 * The web view's server for local files starts where a range says, and
 * then sends on to the end of the file whatever end was asked for. So the
 * answer is read as it comes, and let go of once enough has.
 */
export async function readFile(
  uri: string,
  start: number,
  length: number,
): Promise<ArrayBuffer> {
  // Given up on if it takes too long: a read that never came back would
  // leave whatever asked for it (playback) waiting for good.
  const stop = new AbortController();
  const late = setTimeout(() => stop.abort(), READ_TIMEOUT_MS);
  try {
    const res = await fetch(Capacitor.convertFileSrc(uri), {
      headers: { Range: `bytes=${start}-` },
      signal: stop.signal,
    });
    if (!res.ok || !res.body) {
      throw new Error(`Reading downloaded audio failed (${res.status})`);
    }
    const reader = res.body.getReader();
    const out = new Uint8Array(length);
    let have = 0;
    while (have < length) {
      const { done, value } = await reader.read();
      if (done) break;
      const piece = value.subarray(0, length - have);
      out.set(piece, have);
      have += piece.length;
    }
    return out.buffer.slice(0, have);
  } catch (err) {
    if (stop.signal.aborted) {
      throw new Error("Reading downloaded audio timed out");
    }
    throw err;
  } finally {
    clearTimeout(late);
    // Enough has come: the rest of the file isn't to be sent.
    stop.abort();
  }
}

/** Removes a downloaded file. */
export async function removeFile(uri: string): Promise<void> {
  await Filesystem.deleteFile({ path: uri }).catch(() => {});
}

/**
 * Removes every file that isn't one of `kept` (their `uri`s): what
 * downloads left behind that were cut short, by the app's closing say.
 * Call at startup, when no download is running.
 */
export async function removeStrayFiles(
  kept: ReadonlySet<string>,
): Promise<void> {
  const listed = await listFiles().catch(() => []);
  // By name: the one file may be addressed in more than one way.
  const name = (uri: string) => uri.slice(uri.lastIndexOf("/") + 1);
  const names = new Set([...kept].map(name));
  for (const file of listed) {
    if (!names.has(file.name)) await removeFile(file.uri);
  }
}
