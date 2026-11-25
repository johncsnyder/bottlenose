import { assertEquals } from "@std/assert";
import { LruIndex } from "./audio_cache.ts";
import { id3v2Size, parseMp3 } from "./mp3.ts";

Deno.test("LruIndex evicts least recently used entries first", () => {
  const lru = new LruIndex();
  lru.set("a", 40, 1);
  lru.set("b", 40, 2);
  lru.set("c", 40, 3);
  assertEquals(lru.total, 120);
  assertEquals(lru.evict(120), []);
  lru.touch("a"); // now the most recently used
  assertEquals(lru.evict(100), ["b"]);
  assertEquals(lru.total, 80);
  lru.set("d", 70);
  assertEquals(lru.evict(100), ["c", "a"]);
  assertEquals([lru.has("a"), lru.has("d"), lru.total], [false, true, 70]);
});

Deno.test("LruIndex never evicts the entry in use", () => {
  const lru = new LruIndex();
  lru.set("old", 60, 1);
  lru.set("playing", 60, 2);
  lru.set("new", 60, 3);
  assertEquals(lru.evict(120, "old"), ["playing"]);
  // Even when it alone is over the limit.
  assertEquals(lru.evict(10, "old"), ["new"]);
  assertEquals([lru.has("old"), lru.total], [true, 60]);
});

Deno.test("LruIndex replaces an entry's size", () => {
  const lru = new LruIndex();
  lru.set("a", 10);
  lru.set("a", 30);
  assertEquals(lru.total, 30);
});

Deno.test("id3v2Size reads the syncsafe tag size", () => {
  const tag = new Uint8Array([0x49, 0x44, 0x33, 4, 0, 0, 0, 0, 0x02, 0x01]);
  assertEquals(id3v2Size(tag), 10 + 257);
  assertEquals(id3v2Size(new Uint8Array([0xff, 0xfb, 0x90, 0x00])), 0);
});

/** An MPEG1 Layer III, 128 kbit/s, 44.1 kHz, stereo frame header. */
const HEADER = [0xff, 0xfb, 0x90, 0x00];

Deno.test("parseMp3 estimates duration from a constant bitrate", () => {
  const bytes = new Uint8Array(200);
  bytes.set(HEADER, 7); // found after padding
  const info = parseMp3(bytes, 0, 16000 * 60)!; // 16 kB/s for a minute
  assertEquals([info.bitrate, info.sampleRate, info.duration], [
    128,
    44100,
    60,
  ]);
  assertEquals(parseMp3(new Uint8Array(200), 0, 1000), undefined);
});

Deno.test("parseMp3 uses the Xing frame count when present", () => {
  const bytes = new Uint8Array(200);
  bytes.set(HEADER, 0);
  const tag = 4 + 32; // after the stereo side info
  bytes.set([..."Info"].map((c) => c.charCodeAt(0)), tag);
  new DataView(bytes.buffer).setUint32(tag + 4, 1); // flags: has frame count
  new DataView(bytes.buffer).setUint32(tag + 8, 44100); // frames
  assertEquals(parseMp3(bytes, 0, 123)!.duration, 1152);
});
