/**
 * Builds the Android app as a signed app bundle (.aab), the file Google Play
 * takes: in the Play Console, upload it to a release.
 *
 *   deno task android:bundle
 *
 * It is signed with the release key, which is found through the same
 * environment variables as the Gradle build reads (android/app/build.gradle):
 * BOTTLENOSE_KEYSTORE, the keystore's path, and BOTTLENOSE_KEYSTORE_PASSWORD.
 * Without them, the keystore and a file holding its password are looked for
 * in ~/.android.
 */
import { join } from "@std/path";
import { ROOT } from "./build.ts";

const home = Deno.env.get("HOME") ?? "";
const keystore = Deno.env.get("BOTTLENOSE_KEYSTORE") ??
  join(home, ".android", "bottlenose-release.jks");
const password = Deno.env.get("BOTTLENOSE_KEYSTORE_PASSWORD") ??
  await Deno.readTextFile(
    join(home, ".android", "bottlenose-release.password"),
  ).then((text) => text.trim()).catch(() => undefined);

try {
  await Deno.stat(keystore);
} catch {
  console.error(`No keystore at ${keystore}. Set BOTTLENOSE_KEYSTORE.`);
  Deno.exit(1);
}
if (!password) {
  console.error("No keystore password. Set BOTTLENOSE_KEYSTORE_PASSWORD.");
  Deno.exit(1);
}

async function run(cmd: string, args: string[], cwd = ROOT): Promise<void> {
  const { success } = await new Deno.Command(cmd, {
    args,
    cwd,
    env: {
      BOTTLENOSE_KEYSTORE: keystore,
      BOTTLENOSE_KEYSTORE_PASSWORD: password!,
    },
  }).spawn().status;
  if (!success) Deno.exit(1);
}

const android = join(ROOT, "android");
await run("deno", ["task", "android:sync"]);
await run("./gradlew", ["bundleRelease"], android);

const gradle = await Deno.readTextFile(join(android, "app", "build.gradle"));
const version = gradle.match(/versionName "(.*)"/)?.[1] ?? "unknown";
const code = gradle.match(/versionCode (\d+)/)?.[1] ?? "?";
const built = join(android, "app/build/outputs/bundle/release/app-release.aab");
const out = join(android, "app/build/outputs", `bottlenose-${version}.aab`);
await Deno.copyFile(built, out);
console.log(`\nBuilt version ${version} (version code ${code}):\n${out}`);
