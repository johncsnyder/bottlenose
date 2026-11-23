import { assertEquals } from "@std/assert";
import {
  type Episode,
  formatClock,
  formatMinutes,
  formatSpeed,
  groupByRecency,
  matchesFilter,
  SAMPLE_EPISODES,
  timeLabel,
} from "./episodes.ts";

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
  assertEquals(matchesFilter(ep({ minutes: 20 }), "short", dl), true);
  assertEquals(matchesFilter(ep({ minutes: 21 }), "short", dl), false);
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
