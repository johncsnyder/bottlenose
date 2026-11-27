import { assertEquals } from "@std/assert";

/**
 * What a component in ui/ may import: Preact itself, other ui/ files, and
 * the episode and show models (types and pure helpers). Not hooks, signals
 * or app state: components are given everything through props.
 */
const ALLOWED = /^(preact|\.\/.+|\.\.\/(episodes|shows)\.ts)$/;

Deno.test("ui components import no hooks or app state", async () => {
  const dir = new URL(".", import.meta.url);
  const offenders: string[] = [];
  for await (const entry of Deno.readDir(dir)) {
    // Stories stand in for the app, so they may hold state.
    if (!entry.name.endsWith(".tsx") || entry.name.includes("stories")) {
      continue;
    }
    const source = await Deno.readTextFile(new URL(entry.name, dir));
    for (const [, from] of source.matchAll(/\bfrom\s+"([^"]+)"/g)) {
      if (!ALLOWED.test(from)) offenders.push(`${entry.name}: ${from}`);
    }
  }
  assertEquals(offenders, []);
});
