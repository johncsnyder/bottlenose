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

/** Fetches a text resource (an RSS feed). */
export async function fetchText(url: string): Promise<string> {
  if (native) {
    const res = await CapacitorHttp.get({ url, responseType: "text" });
    if (res.status < 200 || res.status >= 300) {
      throw new Error(`Request failed (${res.status})`);
    }
    return typeof res.data === "string" ? res.data : JSON.stringify(res.data);
  }
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Request failed (${res.status})`);
  return res.text();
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
