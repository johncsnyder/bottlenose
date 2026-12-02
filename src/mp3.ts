/**
 * Just enough MP3 parsing to stream by byte range: where the audio starts
 * (after any ID3v2 tag) and how long it is, so a time maps to a byte offset.
 */

/** Size of the ID3v2 tag at the start of `bytes` (0 if there isn't one). */
export function id3v2Size(bytes: Uint8Array): number {
  if (
    bytes.length < 10 || bytes[0] !== 0x49 || bytes[1] !== 0x44 ||
    bytes[2] !== 0x33
  ) {
    return 0;
  }
  // Four 7-bit ("syncsafe") bytes, plus the header and optional footer.
  const size = (bytes[6] & 0x7f) << 21 | (bytes[7] & 0x7f) << 14 |
    (bytes[8] & 0x7f) << 7 | (bytes[9] & 0x7f);
  return 10 + size + (bytes[5] & 0x10 ? 10 : 0);
}

export interface Mp3Info {
  /** kbit/s of the first frame. */
  bitrate: number;
  sampleRate: number;
  /** Seconds. Exact with a Xing/Info header, else assumes constant bitrate. */
  duration: number;
}

const BITRATES_V1 = [
  0,
  32,
  40,
  48,
  56,
  64,
  80,
  96,
  112,
  128,
  160,
  192,
  224,
  256,
  320,
];
const BITRATES_V2 = [
  0,
  8,
  16,
  24,
  32,
  40,
  48,
  56,
  64,
  80,
  96,
  112,
  128,
  144,
  160,
];
const SAMPLE_RATES = [44100, 48000, 32000];
/** How far past `offset` to look for the first frame (tags may be padded). */
const SCAN_BYTES = 4096;

export interface FrameHeader {
  /** Bytes in the frame, header included. */
  size: number;
  /** kbit/s. */
  bitrate: number;
  sampleRate: number;
  /** Seconds of audio in the frame. */
  seconds: number;
  mono: boolean;
  /** MPEG1 (else MPEG2 or 2.5, with half the samples per frame). */
  v1: boolean;
  /** Bytes between the header and the side info: a checksum, if present. */
  crcBytes: number;
}

/** The MPEG Layer III frame header at `i`, if there is one. */
export function frameHeader(
  bytes: Uint8Array,
  i: number,
): FrameHeader | undefined {
  if (i + 4 > bytes.length) return undefined;
  if (bytes[i] !== 0xff || (bytes[i + 1] & 0xe0) !== 0xe0) return undefined;
  const version = (bytes[i + 1] >> 3) & 3; // 3: MPEG1, 2: MPEG2, 0: MPEG2.5
  const layer = (bytes[i + 1] >> 1) & 3; // 1: Layer III
  const bitrateIndex = bytes[i + 2] >> 4;
  const rateIndex = (bytes[i + 2] >> 2) & 3;
  if (
    version === 1 || layer !== 1 || bitrateIndex === 0 ||
    bitrateIndex === 15 || rateIndex === 3
  ) {
    return undefined;
  }
  const v1 = version === 3;
  const bitrate = (v1 ? BITRATES_V1 : BITRATES_V2)[bitrateIndex];
  const sampleRate = SAMPLE_RATES[rateIndex] >>
    (v1 ? 0 : version === 2 ? 1 : 2);
  const padding = (bytes[i + 2] >> 1) & 1;
  return {
    size: Math.floor((v1 ? 144 : 72) * bitrate * 1000 / sampleRate) + padding,
    bitrate,
    sampleRate,
    seconds: (v1 ? 1152 : 576) / sampleRate,
    mono: (bytes[i + 3] >> 6) === 3,
    v1,
    crcBytes: bytes[i + 1] & 1 ? 0 : 2,
  };
}

/**
 * Reads the first MPEG Layer III frame at or after `offset`. `audioBytes` is
 * the size of the audio (file size minus the ID3 tag).
 */
export function parseMp3(
  bytes: Uint8Array,
  offset: number,
  audioBytes: number,
): Mp3Info | undefined {
  const last = Math.min(bytes.length - 4, offset + SCAN_BYTES);
  for (let i = Math.max(0, offset); i <= last; i++) {
    const frame = frameHeader(bytes, i);
    if (!frame) continue;
    const { bitrate, sampleRate, mono, v1 } = frame;

    // A Xing/Info header (after the side info) gives the exact frame count.
    const tag = i + 4 + (v1 ? (mono ? 17 : 32) : (mono ? 9 : 17));
    const name = String.fromCharCode(...bytes.subarray(tag, tag + 4));
    if ((name === "Xing" || name === "Info") && bytes.length >= tag + 12) {
      const view = new DataView(bytes.buffer, bytes.byteOffset + tag + 4, 8);
      const frames = view.getUint32(0) & 1 ? view.getUint32(4) : 0;
      if (frames > 0) {
        return {
          bitrate,
          sampleRate,
          duration: frames * frame.seconds,
        };
      }
    }
    return { bitrate, sampleRate, duration: audioBytes * 8 / (bitrate * 1000) };
  }
  return undefined;
}
