import { assert, assertStringIncludes } from "@std/assert";
import { join } from "@std/path";
import { build, DIST } from "./build.ts";

Deno.test("build emits the app shell with a stamped service worker", async () => {
  await build();
  for (const f of ["index.html", "main.js", "sw.js", "manifest.webmanifest"]) {
    assert((await Deno.stat(join(DIST, f))).isFile, `${f} missing`);
  }
  const sw = await Deno.readTextFile(join(DIST, "sw.js"));
  assert(!sw.includes("__BUILD_ID__"), "BUILD_ID placeholder not replaced");
  assertStringIncludes(
    await Deno.readTextFile(join(DIST, "main.js")),
    "Hello, world!",
  );
});
