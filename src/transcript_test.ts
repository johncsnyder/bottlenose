import { assertEquals, assertThrows } from "@std/assert";
import {
  fileToShow,
  lengthMismatch,
  paragraphsOf,
  parseTranscript,
  showToFile,
  type Word,
  wordAt,
} from "./transcript.ts";

Deno.test("parseTranscript reads words, and passes over the spaces between", () => {
  const words = parseTranscript({
    version: "1.0.0",
    segments: [
      { speaker: "Kevin", startTime: 0.08, endTime: 0.32, body: "Have" },
      { speaker: "Kevin", startTime: 0.32, endTime: 0.32, body: " " },
      { speaker: "Kevin", startTime: 0.32, endTime: 0.56, body: "either" },
      { startTime: 1, body: " of you? " },
      { startTime: "soon", body: "lost" },
    ],
  });
  assertEquals(words, [
    { start: 0.08, end: 0.32, text: "Have", speaker: "Kevin" },
    { start: 0.32, end: 0.56, text: "either", speaker: "Kevin" },
    // No end given: it ends where it starts. No speaker: none.
    { start: 1, end: 1, text: "of you?", speaker: undefined },
  ]);
  assertThrows(() => parseTranscript({ cues: [] }));
  assertThrows(() => parseTranscript(null));
});

const word = (start: number, text: string, speaker?: string): Word => ({
  start,
  end: start + 0.4,
  text,
  speaker,
});

Deno.test("paragraphsOf breaks at a new speaker, a pause, and where it's told to", () => {
  const words = [
    word(0, "Hello", "A"),
    word(0.5, "there.", "A"),
    word(1, "Hi.", "B"),
    word(1.5, "So,", "A"),
    word(6, "after", "A"), // a long pause
    word(6.5, "the", "A"),
    word(7, "break.", "A"),
  ];
  const shape = (ps: ReturnType<typeof paragraphsOf>) =>
    ps.map((p) => [p.speaker, p.first, p.count]);
  assertEquals(shape(paragraphsOf(words)), [
    ["A", 0, 2],
    ["B", 2, 1],
    ["A", 3, 1],
    ["A", 4, 3],
  ]);
  // Something comes between "the" and "break.".
  assertEquals(shape(paragraphsOf(words, new Set([6]))).slice(3), [
    ["A", 4, 2],
    ["A", 6, 1],
  ]);
});

Deno.test("paragraphsOf ends a long paragraph at a full stop", () => {
  const sentence = (at: number) =>
    Array.from(
      { length: 20 },
      (_, i) => word(at + i * 0.4, i === 19 ? "end." : "wordy"),
    );
  const words = [0, 8, 16, 24, 32, 40].flatMap(sentence);
  const ps = paragraphsOf(words);
  // Each sentence is 119 characters: three make a paragraph.
  assertEquals(ps.map((p) => p.count), [60, 60]);
});

Deno.test("wordAt finds the word being said", () => {
  const words = [word(1, "a"), word(2, "b"), word(3, "c")];
  assertEquals(
    [0, 1, 1.9, 2, 99].map((t) => wordAt(words, t)),
    [-1, 0, 0, 1, 2],
  );
  assertEquals(wordAt([], 5), -1);
});

Deno.test("times are carried between the file and the show by its ads", () => {
  // A minute of ads before the show, and half a minute ten minutes in.
  const ads = [{ start: 0, end: 60 }, { start: 660, end: 690 }];
  assertEquals(fileToShow(60, ads), 0);
  assertEquals(fileToShow(360, ads), 300);
  // Inside an ad: the moment it interrupts.
  assertEquals(fileToShow(30, ads), 0);
  assertEquals(fileToShow(675, ads), 600);
  assertEquals(fileToShow(700, ads), 610);
  // And back: after every ad that comes before, or at it.
  assertEquals(showToFile(0, ads), 60);
  assertEquals(showToFile(300, ads), 360);
  assertEquals(showToFile(599, ads), 659);
  assertEquals(showToFile(600, ads), 690);
  assertEquals(showToFile(610, ads), 700);
  // No ads: the same time.
  assertEquals([fileToShow(42, []), showToFile(42, [])], [42, 42]);
});

Deno.test("lengthMismatch says when the audio is longer than its feed says", () => {
  // As long as the feed says, or near enough.
  assertEquals(lengthMismatch(1800, 1800), 0);
  assertEquals(lengthMismatch(1810, 1800), 0);
  // Shorter: nothing was missed.
  assertEquals(lengthMismatch(1700, 1800), 0);
  // A minute over: an ad was missed.
  assertEquals(lengthMismatch(1860, 1800), 60);
  // Nothing to go by.
  assertEquals(lengthMismatch(1860, 0), 0);
  assertEquals(lengthMismatch(0, 1800), 0);
});
