/**
 * Production build: copies public/ into dist/ and bundles the TypeScript
 * entry points (app + service worker) into plain browser JS.
 *
 *   deno task build            # minified build
 *   deno task build --dev      # unminified, with inline source maps
 */
import { copy, emptyDir } from "@std/fs";
import { fromFileUrl, join } from "@std/path";

const ROOT = fromFileUrl(new URL("..", import.meta.url));
export const SRC = join(ROOT, "src");
export const PUBLIC = join(ROOT, "public");
export const DIST = join(ROOT, "dist");

const ENTRIES = ["main.ts", "sw.ts"];

export async function build({ dev = false } = {}): Promise<void> {
  const start = performance.now();
  await emptyDir(DIST);
  await copy(PUBLIC, DIST, { overwrite: true });

  for (const entry of ENTRIES) {
    const out = join(DIST, entry.replace(/\.ts$/, ".js"));
    const args = [
      "bundle",
      "--quiet",
      "--platform=browser",
      `--output=${out}`,
      ...(dev ? ["--sourcemap=inline"] : ["--minify"]),
      join(SRC, entry),
    ];
    const { success, stderr } = await new Deno.Command(Deno.execPath(), {
      args,
      stderr: "piped",
    }).output();
    if (!success) {
      throw new Error(
        `Bundling ${entry} failed:\n${new TextDecoder().decode(stderr)}`,
      );
    }
  }

  // Stamp the service worker so every build invalidates the old cache.
  const swPath = join(DIST, "sw.js");
  const buildId = Date.now().toString(36);
  const sw = await Deno.readTextFile(swPath);
  await Deno.writeTextFile(swPath, sw.replaceAll("__BUILD_ID__", buildId));

  const ms = Math.round(performance.now() - start);
  console.log(`Built dist/ (${dev ? "dev" : "prod"}, ${buildId}) in ${ms}ms`);
}

if (import.meta.main) {
  await build({ dev: Deno.args.includes("--dev") });
}
