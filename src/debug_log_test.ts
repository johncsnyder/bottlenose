import { assertEquals, assertStringIncludes } from "@std/assert";
import { describe } from "./debug_log.ts";

Deno.test("describe gives an error's name, message and where it came from", () => {
  const err = new TypeError("Failed to fetch");
  err.stack = "TypeError: Failed to fetch\n    at fetchRange (main.js:1:2)";
  assertEquals(
    describe(err),
    "TypeError: Failed to fetch\n  at fetchRange (main.js:1:2)",
  );
});

Deno.test("describe says what caused an error", () => {
  const cause = new Error("No room");
  cause.stack = "";
  const err = new Error("Download failed", { cause });
  err.stack = "";
  assertEquals(
    describe(err),
    "Error: Download failed\n  caused by Error: No room",
  );
});

Deno.test("describe shows objects as JSON, and falls back to their name", () => {
  assertEquals(describe("as it is"), "as it is");
  assertEquals(describe({ status: 403 }), '{"status":403}');
  assertEquals(describe(undefined), "undefined");
  const loop: Record<string, unknown> = {};
  loop.self = loop;
  assertStringIncludes(describe(loop), "object");
});
