import { assert, assertStringIncludes } from "@std/assert";
import { join } from "@std/path";
import { BEER_DIST, build, DIST, FONTS_DIST } from "./build.ts";

Deno.test("build emits the app shell with a stamped service worker", async () => {
  await build();
  for (const f of ["index.html", "main.js", "sw.js", "manifest.webmanifest"]) {
    assert((await Deno.stat(join(DIST, f))).isFile, `${f} missing`);
  }
  const sw = await Deno.readTextFile(join(DIST, "sw.js"));
  assert(!sw.includes("__BUILD_ID__"), "BUILD_ID placeholder not replaced");
  assertStringIncludes(
    await Deno.readTextFile(join(DIST, "main.js")),
    "Nothing here. Try another filter.",
  );
});

Deno.test("build vendors Beer CSS and fonts locally so the app works offline", async () => {
  await build();
  for (const f of ["beer.min.css", "material-symbols-outlined.woff2"]) {
    assert((await Deno.stat(join(BEER_DIST, f))).isFile, `${f} missing`);
  }
  for (const f of ["inter-latin-wght-normal.woff2"]) {
    assert((await Deno.stat(join(FONTS_DIST, f))).isFile, `${f} missing`);
  }
  const sw = await Deno.readTextFile(join(DIST, "sw.js"));
  assertStringIncludes(sw, "vendor/beercss/beer.min.css");
  assertStringIncludes(sw, "vendor/fonts/inter-latin-wght-normal.woff2");
  const html = await Deno.readTextFile(join(DIST, "index.html"));
  assert(!html.includes("cdn.jsdelivr"), "index.html must not load from a CDN");
});
