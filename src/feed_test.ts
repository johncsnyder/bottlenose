import { assertEquals } from "@std/assert";
import { parseDuration } from "./feed.ts";

Deno.test("parseDuration handles seconds, mm:ss and hh:mm:ss", () => {
  assertEquals(parseDuration("3600"), 3600);
  assertEquals(parseDuration("62:05"), 62 * 60 + 5);
  assertEquals(parseDuration("1:02:05"), 3725);
  assertEquals(parseDuration(" 45 "), 45);
  assertEquals(parseDuration(undefined), 0);
  assertEquals(parseDuration("about an hour"), 0);
});
