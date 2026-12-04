import { assertEquals, assertThrows } from "@std/assert";
import { join } from "@std/path";
import { ROOT } from "./build.ts";
import {
  bumped,
  bumpGradle,
  bumpVersionFile,
  bumpXcodeProject,
} from "./bump.ts";

Deno.test("bumped raises one part and zeroes those after it", () => {
  assertEquals(bumped("0.1.9", "patch"), "0.1.10");
  assertEquals(bumped("0.1.9", "minor"), "0.2.0");
  assertEquals(bumped("0.1.9", "major"), "1.0.0");
  assertThrows(() => bumped("1.0", "patch"));
  assertThrows(() => bumped("1.0.x", "patch"));
});

Deno.test("bumping rewrites the app's and the Android and iOS projects' versions", () => {
  const next = bumpVersionFile(
    'export const VERSION = "0.1.0";\nexport const BETA = true;\n',
    "patch",
  );
  assertEquals([next.from, next.to, next.beta], ["0.1.0", "0.1.1", true]);
  assertEquals(
    next.source,
    'export const VERSION = "0.1.1";\nexport const BETA = true;\n',
  );
  assertEquals(
    bumpGradle('  versionCode 7\n  versionName "0.1.0-beta"\n', "0.1.1-beta"),
    '  versionCode 8\n  versionName "0.1.1-beta"\n',
  );
  // In each of the Xcode project's configurations.
  assertEquals(
    bumpXcodeProject(
      "CURRENT_PROJECT_VERSION = 12;\nMARKETING_VERSION = 0.1.0;\n".repeat(2),
      "0.1.1",
    ),
    "CURRENT_PROJECT_VERSION = 13;\nMARKETING_VERSION = 0.1.1;\n".repeat(2),
  );
  assertThrows(() => bumpXcodeProject("MARKETING_VERSION = 1.0;", "1.0.0"));
});

Deno.test("the Android project's version is the app's", async () => {
  const app = await Deno.readTextFile(join(ROOT, "src", "version.ts"));
  const version = app.match(/VERSION = "([^"]+)"/)![1];
  const name = /BETA = true/.test(app) ? `${version}-beta` : version;
  const gradle = await Deno.readTextFile(
    join(ROOT, "android", "app", "build.gradle"),
  );
  assertEquals(gradle.match(/versionName "([^"]*)"/)![1], name);
});

Deno.test("the iOS project's version is the app's", async () => {
  const app = await Deno.readTextFile(join(ROOT, "src", "version.ts"));
  const project = await Deno.readTextFile(
    join(ROOT, "ios", "App", "App.xcodeproj", "project.pbxproj"),
  );
  assertEquals(
    [...project.matchAll(/MARKETING_VERSION = ([^;]+);/g)].map((m) => m[1]),
    Array(2).fill(app.match(/VERSION = "([^"]+)"/)![1]),
  );
});
