/**
 * Raises the app's version, for publishing a new one: in src/version.ts
 * (what the app shows), in the Android project, whose version code also
 * goes up by one, and in the iOS project, whose build number does.
 *
 *   deno task bump         # 0.1.0 -> 0.1.1
 *   deno task bump minor   # 0.1.1 -> 0.2.0
 *   deno task bump major   # 0.2.0 -> 1.0.0
 */
import { join } from "@std/path";
import { ROOT } from "./build.ts";

export type Part = "major" | "minor" | "patch";
const PARTS: Part[] = ["major", "minor", "patch"];

/** The version after `version` ("1.2.3"), raised at `part`. */
export function bumped(version: string, part: Part): string {
  const numbers = version.split(".").map(Number);
  if (numbers.length !== 3 || numbers.some((n) => !Number.isInteger(n))) {
    throw new Error(`Not a version: ${version}`);
  }
  const at = PARTS.indexOf(part);
  return numbers.map((n, i) => i < at ? n : i === at ? n + 1 : 0).join(".");
}

/** src/version.ts with its version replaced; also returns the old one. */
export function bumpVersionFile(
  source: string,
  part: Part,
): { source: string; from: string; to: string; beta: boolean } {
  const match = source.match(/VERSION = "([^"]+)"/);
  if (!match) throw new Error("No VERSION in src/version.ts");
  const to = bumped(match[1], part);
  return {
    source: source.replace(match[0], `VERSION = "${to}"`),
    from: match[1],
    to,
    beta: /BETA = true/.test(source),
  };
}

/** The Android build.gradle with `name` and the next version code. */
export function bumpGradle(source: string, name: string): string {
  const code = source.match(/versionCode (\d+)/);
  if (!code || !/versionName "[^"]*"/.test(source)) {
    throw new Error("No version in android/app/build.gradle");
  }
  return source
    .replace(code[0], `versionCode ${Number(code[1]) + 1}`)
    .replace(/versionName "[^"]*"/, `versionName "${name}"`);
}

/**
 * The Xcode project with `version` and the next build number, in each of
 * its configurations.
 */
export function bumpXcodeProject(source: string, version: string): string {
  const builds = [...source.matchAll(/CURRENT_PROJECT_VERSION = (\d+);/g)]
    .map((m) => Number(m[1]));
  if (builds.length === 0 || !/MARKETING_VERSION = [^;]+;/.test(source)) {
    throw new Error("No version in the Xcode project");
  }
  return source
    .replace(
      /CURRENT_PROJECT_VERSION = \d+;/g,
      `CURRENT_PROJECT_VERSION = ${Math.max(...builds) + 1};`,
    )
    .replace(/MARKETING_VERSION = [^;]+;/g, `MARKETING_VERSION = ${version};`);
}

if (import.meta.main) {
  const part = (Deno.args[0] ?? "patch") as Part;
  if (!PARTS.includes(part)) {
    console.error("Usage: deno task bump [major|minor|patch]");
    Deno.exit(1);
  }
  const versionPath = join(ROOT, "src", "version.ts");
  const gradlePath = join(ROOT, "android", "app", "build.gradle");
  const xcodePath = join(
    ROOT,
    "ios",
    "App",
    "App.xcodeproj",
    "project.pbxproj",
  );
  const next = bumpVersionFile(await Deno.readTextFile(versionPath), part);
  const name = next.beta ? `${next.to}-beta` : next.to;
  const gradle = bumpGradle(await Deno.readTextFile(gradlePath), name);
  // Without "-beta": Apple takes numbers only.
  const xcode = bumpXcodeProject(await Deno.readTextFile(xcodePath), next.to);
  await Deno.writeTextFile(versionPath, next.source);
  await Deno.writeTextFile(gradlePath, gradle);
  await Deno.writeTextFile(xcodePath, xcode);
  console.log(`${next.from} -> ${next.to}${next.beta ? " (beta)" : ""}`);
}
