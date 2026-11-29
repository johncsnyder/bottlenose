/**
 * Production build: copies public/ into dist/ and bundles the TypeScript
 * entry points (app + service worker) into plain browser JS.
 *
 *   deno task build            # minified build
 *   deno task build --dev      # unminified, with inline source maps
 *
 * A dev build made with the BOTTLENOSE_SAMPLES environment variable set (to
 * anything) fills the app with made-up shows and episodes
 * (src/sample_data.ts). Production builds never include them.
 */
import { copy, emptyDir, ensureDir } from "@std/fs";
import { basename, fromFileUrl, join } from "@std/path";

export const ROOT = fromFileUrl(new URL("..", import.meta.url));
export const SRC = join(ROOT, "src");
export const PUBLIC = join(ROOT, "public");
export const DIST = join(ROOT, "dist");

/** Beer CSS assets served from dist/vendor/beercss/ (no CDN, so it works offline). */
const BEER_SRC = join(ROOT, "node_modules", "beercss", "dist", "cdn");
export const BEER_DIST = join(DIST, "vendor", "beercss");
const BEER_FILES = [
  "beer.min.css",
  "material-symbols-outlined.woff2", // default icon font
  "material-symbols-subset.woff2", // icons Beer uses internally
];

async function copyBeer(): Promise<void> {
  await ensureDir(BEER_DIST);
  const files = [...BEER_FILES];
  // Shape masks (used by the `shape` helper classes) are referenced from CSS.
  for await (const e of Deno.readDir(BEER_SRC)) {
    if (e.isFile && e.name.endsWith(".svg")) files.push(e.name);
  }
  await Promise.all(
    files.map((f) =>
      Deno.copyFile(join(BEER_SRC, f), join(BEER_DIST, basename(f)))
    ),
  );
}

/** Self-hosted web fonts (declared in public/styles.css), served from dist/vendor/fonts/. */
export const FONTS_DIST = join(DIST, "vendor", "fonts");
const FONTS = [
  "@fontsource-variable/inter/files/inter-latin-wght-normal.woff2",
  "@fontsource-variable/space-grotesk/files/space-grotesk-latin-wght-normal.woff2",
];

async function copyFonts(): Promise<void> {
  await ensureDir(FONTS_DIST);
  await Promise.all(
    FONTS.map((f) =>
      Deno.copyFile(
        join(ROOT, "node_modules", f),
        join(FONTS_DIST, basename(f)),
      )
    ),
  );
}

/** Each entry point in src/, and the file in dist/ it is bundled into. */
const ENTRIES = [["main.tsx", "main.js"], ["sw.ts", "sw.js"]];
/** The app's entry point with the sample data added. */
const SAMPLES_ENTRY = "main_samples.tsx";

export async function build({ dev = false } = {}): Promise<void> {
  const samples = dev && !!Deno.env.get("BOTTLENOSE_SAMPLES");
  const start = performance.now();
  await emptyDir(DIST);
  await copy(PUBLIC, DIST, { overwrite: true });
  await copyBeer();
  await copyFonts();

  for (const [source, output] of ENTRIES) {
    const entry = samples && output === "main.js" ? SAMPLES_ENTRY : source;
    const out = join(DIST, output);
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
  const kind = dev ? (samples ? "dev, sample data" : "dev") : "prod";
  console.log(`Built dist/ (${kind}, ${buildId}) in ${ms}ms`);
}

if (import.meta.main) {
  await build({ dev: Deno.args.includes("--dev") });
}
