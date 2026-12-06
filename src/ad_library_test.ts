import { assertEquals } from "@std/assert";
import {
  AdLibrary,
  EDGE_BYTES,
  findHiddenAds,
  learnAds,
  printOf,
} from "./ad_library.ts";
import { adRanges, type Segment } from "./ads.ts";

/** A second of "audio" is this many bytes here. */
const RATE = 1000;

/** Bytes that are a recording's alone: no two `seed`s give the same. */
function recording(seed: number, seconds: number): Uint8Array {
  const bytes = new Uint8Array(seconds * RATE);
  let x = seed * 2654435761 >>> 0;
  for (let i = 0; i < bytes.length; i++) {
    x = (x * 1664525 + 1013904223) >>> 0;
    bytes[i] = x >>> 24;
  }
  return bytes;
}

/** A file of recordings end to end, and where each is in it. */
function file(...parts: Uint8Array[]) {
  const bytes = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  const starts: number[] = [];
  let at = 0;
  for (const p of parts) {
    starts.push(at);
    bytes.set(p, at);
    at += p.length;
  }
  const read = (start: number, end: number) =>
    Promise.resolve(bytes.subarray(start, end));
  /** The segment from part `from` up to part `to`. */
  const segment = (from: number, to = from + 1): Segment => {
    const start = starts[from];
    const end = to < parts.length ? starts[to] : bytes.length;
    return { start, end, seconds: (end - start) / RATE };
  };
  return { read, segment, starts };
}

const AD_A = recording(1, 30);
const AD_B = recording(2, 45);
const SHOW_1 = recording(3, 400);
const SHOW_2 = recording(4, 500);

Deno.test("an ad is known again by its length and both its ends", async () => {
  const one = file(AD_A, SHOW_1);
  const library = new AdLibrary();
  await learnAds(library, [one.segment(0)], one.read, 1);
  assertEquals(library.revision, 1);
  // Met again, elsewhere in another file: nothing new.
  const two = file(SHOW_2, AD_A);
  await learnAds(library, [two.segment(1)], two.read, 2);
  assertEquals([library.revision, library.prints()[0].seen], [1, 2]);
  // Too short to go by.
  assertEquals(
    await printOf({ start: 0, end: EDGE_BYTES, seconds: 2 }, one.read),
    undefined,
  );
});

Deno.test("findHiddenAds takes known ads off the start of the show", async () => {
  // Known from a file where each was a piece of its own.
  const seen = file(AD_A, AD_B);
  const library = new AdLibrary();
  await learnAds(library, [seen.segment(0), seen.segment(1)], seen.read);

  // Here the last two ads of the break run on into the show, unseen.
  const f = file(SHOW_1, AD_B, AD_A, AD_B, SHOW_2);
  const ad = f.segment(1);
  const segments = [f.segment(0), ad, f.segment(2, 5)];
  const result = await findHiddenAds(segments, [ad], [], library, f.read);
  assertEquals(result.segments.map((s) => s.seconds), [400, 45, 30, 45, 500]);
  // The two found were at the start of the stretch; the one given isn't one.
  assertEquals(
    result.segments.map((s) => result.hidden.get(s)),
    [undefined, undefined, "start", "start", undefined],
  );
  assertEquals(adRanges(result.segments, result.ads), [
    { start: 400, end: 520, startByte: f.starts[1], endByte: f.starts[4] },
  ]);
});

Deno.test("findHiddenAds finds a known ad that begins at a zero", async () => {
  const seen = file(AD_A, AD_B);
  const library = new AdLibrary();
  await learnAds(library, [seen.segment(0), seen.segment(1)], seen.read);

  // The break's first ads follow the show without a join that shows; a
  // zero is where one begins, and another is only the show's own.
  const f = file(SHOW_1, AD_A, AD_B, SHOW_2);
  const segments = [f.segment(0, 3), f.segment(3)];
  const zeros = [
    { at: 100 * RATE, time: 100 },
    { at: f.starts[1], time: 400 },
  ];
  const result = await findHiddenAds(segments, [], zeros, library, f.read);
  assertEquals(result.segments.map((s) => s.seconds), [400, 30, 45, 500]);
  assertEquals(
    result.segments.map((s) => result.hidden.get(s)),
    [undefined, "inside", "inside", undefined],
  );
  assertEquals(adRanges(result.segments, result.ads), [
    { start: 400, end: 475, startByte: f.starts[1], endByte: f.starts[3] },
  ]);
});

Deno.test("findHiddenAds leaves alone what only begins like an ad", async () => {
  const seen = file(AD_A);
  const library = new AdLibrary();
  await learnAds(library, [seen.segment(0)], seen.read);

  // The show begins as the ad does, but isn't it to the end; and a short
  // piece left to the show is not looked at, known or not.
  const lookalike = AD_A.slice();
  lookalike.fill(7, lookalike.length - 100);
  const f = file(lookalike, SHOW_1, AD_A);
  const segments = [f.segment(0, 2), f.segment(2)];
  const result = await findHiddenAds(segments, [], [], library, f.read);
  assertEquals(result.segments, segments);
  assertEquals(result.ads, []);
});
