import { assert, assertEquals } from "@std/assert";
import {
  type Episode,
  formatClock,
  formatMinutes,
  formatPublished,
  formatSpeed,
  groupByRecency,
  isPlayed,
  isStarted,
  matchesFilter,
  notesFromText,
  notYetKept,
  releasedRecently,
  timeLabel,
} from "./episodes.ts";
import { SAMPLE_EPISODES } from "./sample_data.ts";

const ep = (over: Partial<Episode>): Episode => ({
  ...SAMPLE_EPISODES[0],
  ...over,
});

Deno.test("formatMinutes", () => {
  assertEquals(formatMinutes(15), "15 min");
  assertEquals(formatMinutes(63), "1h 3m");
});

Deno.test("timeLabel shows remaining time once started", () => {
  assertEquals(timeLabel(ep({ minutes: 15, progress: 0 })), "15 min");
  assertEquals(timeLabel(ep({ minutes: 15, progress: 0.4 })), "9 min left");
});

Deno.test("matchesFilter", () => {
  const dl = new Set(["a"]);
  assertEquals(matchesFilter(ep({ id: "a" }), "downloaded", dl), true);
  assertEquals(matchesFilter(ep({ id: "b" }), "downloaded", dl), false);
  assertEquals(matchesFilter(ep({ progress: 0.5 }), "unplayed", dl), false);
  const none = new Set<string>();
  const fav = new Set(["a"]);
  assertEquals(
    matchesFilter(ep({ id: "a" }), "favorites", dl, none, fav),
    true,
  );
  assertEquals(
    matchesFilter(ep({ id: "b" }), "favorites", dl, none, fav),
    false,
  );
  // Put away, a favorite is under Archived like any other.
  assertEquals(
    matchesFilter(ep({ id: "a" }), "favorites", dl, fav, fav),
    false,
  );
});

Deno.test("matchesFilter keeps archived episodes to the Archived filter", () => {
  const dl = new Set(["a"]);
  const archived = new Set(["a"]);
  const a = ep({ id: "a" });
  assertEquals(matchesFilter(a, "all", dl, archived), false);
  assertEquals(matchesFilter(a, "unplayed", dl, archived), false);
  assertEquals(matchesFilter(a, "downloaded", dl, archived), false);
  assertEquals(matchesFilter(a, "archived", dl, archived), true);
  assertEquals(matchesFilter(ep({ id: "b" }), "archived", dl, archived), false);
  assertEquals(matchesFilter(ep({ id: "b" }), "all", dl, archived), true);
});

Deno.test("groupByRecency groups by calendar day, newest first", () => {
  const now = new Date(2026, 10, 23, 9, 0);
  const at = (d: number, h: number) => new Date(2026, 10, d, h);
  const groups = groupByRecency([
    ep({ id: "old", publishedAt: at(10, 12) }),
    ep({ id: "week", publishedAt: at(20, 12) }),
    ep({ id: "yday", publishedAt: at(22, 23) }),
    ep({ id: "today", publishedAt: at(23, 1) }),
  ], now);
  assertEquals(
    groups.map((g) => [g.label, g.episodes.map((e) => e.id)]),
    [
      ["Today", ["today"]],
      ["Yesterday", ["yday"]],
      ["Earlier this week", ["week"]],
      ["Older", ["old"]],
    ],
  );
});

Deno.test("formatClock", () => {
  assertEquals(formatClock(0), "0:00");
  assertEquals(formatClock(693), "11:33");
  assertEquals(formatClock(3729), "1:02:09");
});

Deno.test("formatSpeed", () => {
  assertEquals(formatSpeed(1), "1.0×");
  assertEquals(formatSpeed(1.25), "1.25×");
  assertEquals(formatSpeed(0.8), "0.8×");
});

Deno.test("timeLabel says Played once finished", () => {
  const e = { ...SAMPLE_EPISODES[0], progress: 1 };
  assertEquals(timeLabel(e), "Played");
  assert(isPlayed(e));
  assert(!isStarted(e));
});

Deno.test("subscribing brings in the last week's episodes", () => {
  const now = new Date(2026, 10, 25, 12).getTime();
  const day = 24 * 60 * 60 * 1000;
  const out = (id: string, daysAgo: number) =>
    ep({ id, publishedAt: new Date(now - daysAgo * day) });
  const list = [out("today", 0), out("six", 6.9), out("eight", 8)];
  assertEquals(releasedRecently(list, now).map((e) => e.id), ["today", "six"]);
});

Deno.test("a refresh adds the episodes not yet kept on the device", () => {
  const kept = [ep({ id: "a" }), ep({ id: "b" })];
  // Old or not: what matters is that it wasn't there before.
  const fresh = [
    ep({ id: "c" }),
    ep({ id: "a" }),
    ep({ id: "old", publishedAt: new Date(2001, 0, 1) }),
  ];
  assertEquals(notYetKept(kept, fresh).map((e) => e.id), ["c", "old"]);
  assertEquals(notYetKept(kept, kept), []);
});

Deno.test("formatPublished adds the year only for other years", () => {
  const now = new Date(2026, 10, 25);
  assert(!formatPublished(new Date(2026, 10, 20), now).includes("2026"));
  assert(formatPublished(new Date(2024, 2, 4), now).includes("2024"));
});

Deno.test("notesFromText makes paragraphs, lists and links", () => {
  const blocks = notesFromText(
    "Intro line.\nSecond line.\n\nIn this episode:\n• One\n- Two\n\nMore at https://example.com/a, or www.example.org.",
  );
  assertEquals(blocks, [
    { type: "p", spans: [{ text: "Intro line.\nSecond line." }] },
    { type: "p", spans: [{ text: "In this episode:" }] },
    { type: "ul", items: [[{ text: "One" }], [{ text: "Two" }]] },
    {
      type: "p",
      spans: [
        { text: "More at " },
        { text: "https://example.com/a", href: "https://example.com/a" },
        { text: ", or " },
        { text: "www.example.org", href: "https://www.example.org" },
        { text: "." },
      ],
    },
  ]);
});
