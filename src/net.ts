/**
 * Requests to podcast hosts (feeds and audio). In the Android app they go
 * through native code, which isn't bound by the browser's cross-origin
 * rules, so every host works. In a browser they use `fetch`, which only
 * works for hosts that allow cross-origin reads.
 */
import { Capacitor, CapacitorHttp, type HttpResponse } from "@capacitor/core";

const native = Capacitor.isNativePlatform();
/** Running as the Android app, where every podcast host can be reached. */
export const isNative = native;

function header(res: HttpResponse, name: string): string | undefined {
  const key = Object.keys(res.headers).find((k) => k.toLowerCase() === name);
  return key ? res.headers[key] : undefined;
}

function decodeBase64(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes.buffer;
}

/**
 * What a host said about the version of a feed it sent, to tell on a later
 * request whether the feed has changed since.
 */
export interface FeedCheck {
  etag?: string;
  lastModified?: string;
}

/** A feed's text, or word that it's the same as the one `last` came with. */
export type FeedResponse =
  | { unchanged: true }
  | { unchanged: false; text: string; check: FeedCheck };

/** A host that hasn't answered, or has stopped sending, in this long is given up on. */
const CONNECT_TIMEOUT_MS = 15_000;
const READ_TIMEOUT_MS = 30_000;
/** In a browser, where the two can't be told apart: the whole request. */
const FETCH_TIMEOUT_MS = 60_000;
/** How long to wait to hear whether a host is there at all. */
const PROBE_TIMEOUT_MS = 10_000;

/**
 * A host can't be read from in a browser: it answers, but doesn't allow
 * pages from elsewhere to read what it sends. Trying again won't help; the
 * apps, whose requests aren't bound by that, can read it.
 */
export class UnreadableOnWeb extends Error {
  constructor(url: string) {
    super(`${new URL(url).host} doesn't allow reading from a web page`);
    this.name = "UnreadableOnWeb";
  }
}

/**
 * Whether a request a browser refused was refused for the host's not
 * allowing it, and not for want of a connection: the two fail alike. Asked
 * in a way that needs no allowing (and gives nothing to read), a host that
 * answers is there. Its front page is asked for too: a host may forbid even
 * that way of asking for the feed itself.
 */
async function refusedByHost(url: string): Promise<boolean> {
  const answers = (address: string) =>
    fetch(address, {
      mode: "no-cors",
      method: "HEAD",
      signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
    }).then(() => true, () => false);
  return await answers(url) || await answers(new URL("/", url).href);
}

/**
 * Fetches an RSS feed. Given what the host said about the copy already held
 * (`last`), the feed is only reported as text if it has changed since.
 *
 * The Android app asks the host for the feed "if changed", and a host that
 * goes along with that sends nothing back when it hasn't. Some hosts send
 * the whole feed regardless, and a browser can't ask (it would need the
 * host's permission): then the feed is unchanged if the host describes it
 * exactly as it did the last one.
 */
export async function fetchFeed(
  url: string,
  last?: FeedCheck,
): Promise<FeedResponse> {
  const same = (check: FeedCheck) =>
    !!last &&
    (check.etag
      ? check.etag === last.etag
      : !!check.lastModified && check.lastModified === last.lastModified);
  if (native) {
    const headers: Record<string, string> = {};
    if (last?.etag) headers["If-None-Match"] = last.etag;
    if (last?.lastModified) headers["If-Modified-Since"] = last.lastModified;
    const res = await CapacitorHttp.get({
      url,
      headers,
      responseType: "text",
      connectTimeout: CONNECT_TIMEOUT_MS,
      readTimeout: READ_TIMEOUT_MS,
    });
    if (last && res.status === 304) return { unchanged: true };
    if (res.status < 200 || res.status >= 300) {
      throw new Error(`Request failed (${res.status})`);
    }
    const check = {
      etag: header(res, "etag"),
      lastModified: header(res, "last-modified"),
    };
    if (same(check)) return { unchanged: true };
    const text = typeof res.data === "string"
      ? res.data
      : JSON.stringify(res.data);
    return { unchanged: false, text, check };
  }
  let res: Response;
  try {
    res = await fetch(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
  } catch (err) {
    // Refused (a TypeError; a timeout is something else): by the host?
    if (err instanceof TypeError && await refusedByHost(url)) {
      throw new UnreadableOnWeb(url);
    }
    throw err;
  }
  if (!res.ok) throw new Error(`Request failed (${res.status})`);
  // A browser shows a cross-origin page Last-Modified, and ETag if allowed.
  const check = {
    etag: res.headers.get("etag") ?? undefined,
    lastModified: res.headers.get("last-modified") ?? undefined,
  };
  if (same(check)) {
    void res.body?.cancel();
    return { unchanged: true };
  }
  return { unchanged: false, text: await res.text(), check };
}

/**
 * Fetches a JSON file (a transcript). In the apps the native code reads
 * the answer by what the host says it is: JSON comes back already read,
 * and anything else as its text.
 */
export async function fetchJson(url: string): Promise<unknown> {
  if (native) {
    const res = await CapacitorHttp.get({
      url,
      responseType: "json",
      connectTimeout: CONNECT_TIMEOUT_MS,
      readTimeout: READ_TIMEOUT_MS,
    });
    if (res.status < 200 || res.status >= 300) {
      throw new Error(`Request failed (${res.status})`);
    }
    return typeof res.data === "string" ? JSON.parse(res.data) : res.data;
  }
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Request failed (${res.status})`);
  return await res.json();
}

/** Fetches a whole (small) file, such as a cover image. */
export async function fetchBytes(
  url: string,
): Promise<{ data: ArrayBuffer; type: string }> {
  if (native) {
    const res = await CapacitorHttp.get({ url, responseType: "arraybuffer" });
    if (res.status < 200 || res.status >= 300) {
      throw new Error(`Request failed (${res.status})`);
    }
    return {
      data: decodeBase64(res.data as string),
      type: header(res, "content-type") ?? "",
    };
  }
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Request failed (${res.status})`);
  return {
    data: await res.arrayBuffer(),
    type: res.headers.get("content-type") ?? "",
  };
}

export interface RangeResult {
  data: ArrayBuffer;
  /** The URL after redirects. */
  url: string;
  /** Size of the whole file, when the response says. */
  total?: number;
}

/** Fetches bytes `start` to `end` (inclusive) of a file. */
export async function fetchRange(
  url: string,
  start: number,
  end: number,
): Promise<RangeResult> {
  const range = `bytes=${start}-${end}`;
  if (native) {
    const res = await CapacitorHttp.get({
      url,
      headers: { Range: range },
      responseType: "arraybuffer",
    });
    if (res.status !== 206) {
      throw new Error(`Range request returned ${res.status}`);
    }
    // "bytes 0-1023/45678"
    const total = Number(header(res, "content-range")?.split("/")[1]);
    return {
      data: decodeBase64(res.data as string),
      url: res.url || url,
      total: total > 0 ? total : undefined,
    };
  }
  const res = await fetch(url, { headers: { Range: range } });
  if (res.status !== 206) {
    throw new Error(`Range request returned ${res.status}`);
  }
  // Browsers hide Content-Range from cross-origin pages: see fileSize.
  return { data: await res.arrayBuffer(), url: res.url };
}

/** A file's size in bytes. */
export async function fileSize(url: string): Promise<number> {
  if (native) {
    const { total } = await fetchRange(url, 0, 0);
    if (!total) throw new Error("Unknown file size");
    return total;
  }
  const head = await fetch(url, { method: "HEAD" });
  const size = Number(head.headers.get("content-length"));
  if (!head.ok || !(size > 0)) throw new Error("Unknown file size");
  return size;
}
