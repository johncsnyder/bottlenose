import { assertEquals } from "@std/assert";
import { adRanges, findAds, type Segment, SpliceScanner } from "./ads.ts";

/** Bytes in an MPEG1 Layer III, 128 kbit/s, 44.1 kHz frame without padding. */
const FRAME_BYTES = 417;
const FRAME_SECONDS = 1152 / 44100;

/** A frame whose bit reservoir pointer is `pointer` (0..511). */
function frame(pointer: number): Uint8Array {
  const bytes = new Uint8Array(FRAME_BYTES);
  bytes.set([0xff, 0xfb, 0x90, 0x00, pointer >> 1, (pointer & 1) << 7]);
  return bytes;
}

function join(parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

/** A piece of audio as an encoder starts it: nothing to borrow at first. */
const piece = (frames: number) =>
  Array.from({ length: frames }, (_, i) => frame(Math.min(i * 60, 480)));
/** Audio encoded without the reservoir. */
const flat = (frames: number) => Array.from({ length: frames }, () => frame(0));

/** Segments as [first frame, frame count], for a file given in `step`s. */
function scan(file: Uint8Array, head = 0, step = 1000): number[][] {
  const scanner = new SpliceScanner();
  for (let i = 0; i < file.length; i += step) {
    scanner.push(file.subarray(i, i + step));
  }
  return scanner.finish().map((s) => [
    (s.start - head) / FRAME_BYTES,
    Math.round(s.seconds / FRAME_SECONDS),
  ]);
}

Deno.test("SpliceScanner cuts where the bit reservoir starts over", () => {
  const file = join([...piece(50), ...piece(30), ...piece(40)]);
  const expected = [[0, 50], [50, 30], [80, 40]];
  assertEquals(scan(file), expected);
  // However the file is divided up as it's read.
  assertEquals(scan(file, 0, 7), expected);
  assertEquals(scan(file, 0, file.length), expected);
});

Deno.test("SpliceScanner gives each segment the bytes up to the next", () => {
  const scanner = new SpliceScanner();
  scanner.push(join([...piece(50), ...piece(30)]));
  assertEquals(
    scanner.finish().map((s) => [s.start, s.end]),
    [[0, 50 * FRAME_BYTES], [50 * FRAME_BYTES, 80 * FRAME_BYTES]],
  );
});

Deno.test("SpliceScanner cuts around audio that has no reservoir", () => {
  const file = join([
    ...piece(50),
    ...flat(40),
    // The show carries on mid-flow, as it was before the ad.
    ...Array.from({ length: 30 }, () => frame(300)),
  ]);
  assertEquals(scan(file), [[0, 50], [50, 40], [90, 30]]);
});

Deno.test("SpliceScanner cuts a run of zeros that began from a low reservoir", () => {
  const file = join([
    ...piece(50),
    frame(40), // too little borrowed for the zero after it to be a reset
    ...flat(40),
    frame(300),
  ]);
  assertEquals(scan(file), [[0, 51], [51, 40], [91, 1]]);
});

Deno.test("SpliceScanner leaves a lone zero in flowing audio alone", () => {
  const file = join([...piece(50), frame(60), frame(0), ...piece(20).slice(1)]);
  assertEquals(scan(file), [[0, 71]]);
});

Deno.test("SpliceScanner notes the zeros it doesn't cut at", () => {
  // A zero after little was borrowed isn't taken for a join, but may be one.
  const file = join([...piece(50), frame(60), frame(0), ...piece(20).slice(1)]);
  const scanner = new SpliceScanner();
  scanner.push(file);
  scanner.finish();
  assertEquals(
    scanner.zeros.map((z) => [
      z.at / FRAME_BYTES,
      Math.round(z.time / FRAME_SECONDS),
    ]),
    [[51, 51]],
  );
  // Not the zero a file begins with, nor one that is cut at.
  const cut = new SpliceScanner();
  cut.push(join([...piece(50), ...piece(20)]));
  cut.finish();
  assertEquals(cut.zeros, []);
});

Deno.test("SpliceScanner passes over tags and stray bytes", () => {
  // An ID3v2 tag of 300 bytes that happens to contain a frame header.
  const tag = new Uint8Array(310);
  tag.set([0x49, 0x44, 0x33, 4, 0, 0, 0, 0, 0x02, 0x2c]);
  tag.set([0xff, 0xfb, 0x90, 0x00], 100);
  const junk = new Uint8Array([1, 2, 0xff, 0xfb, 3]);
  const file = join([tag, ...piece(50), junk, ...piece(30)]);
  const scanner = new SpliceScanner();
  scanner.push(file);
  assertEquals(
    scanner.finish().map((s) => [
      s.start,
      s.end,
      Math.round(s.seconds / FRAME_SECONDS),
    ]),
    [
      // A frame isn't counted unless a frame follows it: not the one before
      // the stray bytes.
      [310, 310 + 50 * FRAME_BYTES + 5, 49],
      [310 + 50 * FRAME_BYTES + 5, file.length, 30],
    ],
  );
  assertEquals(scan(file, 310, 13).map((s) => s[1]), [49, 30]);
});

const segments = (...seconds: number[]): Segment[] =>
  seconds.map((s, i) => ({ start: i, end: i + 1, seconds: s }));

Deno.test("findAds takes the short segments between long ones", () => {
  const list = segments(30, 1200, 60, 30, 900, 15);
  assertEquals(findAds(list, 2100).map((s) => s.seconds), [30, 60, 30, 15]);
  // The feed's duration is in whole minutes, and may be unknown.
  assertEquals(findAds(list, 2160).length, 4);
  assertEquals(findAds(list, 0).length, 4);
});

Deno.test("adRanges gives the ads' times and bytes, joining those in a row", () => {
  const list = segments(30, 1200, 60, 30, 900, 15);
  assertEquals(adRanges(list, findAds(list, 0)), [
    { start: 0, end: 30, startByte: 0, endByte: 1 },
    { start: 1230, end: 1320, startByte: 2, endByte: 4 },
    { start: 2220, end: 2235, startByte: 5, endByte: 6 },
  ]);
  assertEquals(adRanges(list, []), []);
});

Deno.test("findAds keeps the show's own short pieces", () => {
  // An episode with its credits (173 s) joined on between the last ads: with
  // them, what's left is as long as the feed says (2153 s).
  const list = segments(60, 969, 60, 1074, 30, 173, 30);
  assertEquals(findAds(list, 2153).map((s) => s.seconds), [60, 60, 30, 30]);
  // Without a length to go by, every short piece is an ad.
  assertEquals(findAds(list, 0).length, 5);
});

Deno.test("findAds removes nothing rather than part of the show", () => {
  // The feed says the episode is as long as the whole file.
  assertEquals(findAds(segments(30, 1200, 60, 900), 2190), []);
  // A file with no joins, or made of nothing but short pieces.
  assertEquals(findAds(segments(2000), 2000), []);
  assertEquals(findAds(segments(200, 250, 100), 0), []);
  assertEquals(findAds(segments(250, 400, 250), 0), []);
  // A sliver isn't an ad.
  assertEquals(findAds(segments(2, 1200), 1200), []);
});
