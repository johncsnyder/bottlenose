/**
 * Builds the iOS app and uploads it to App Store Connect, for TestFlight:
 *
 *   deno task ios:upload              # for any testers (and the App Store)
 *   deno task ios:upload --internal   # for internal testers only
 *   deno task ios:upload --keep       # build and sign, but don't upload
 *
 * It needs Xcode, signed in to the Apple account of the team the project
 * names (Settings > Accounts): Xcode makes the certificate and profile the
 * upload is signed with. Each upload needs a build number higher than the
 * last (CURRENT_PROJECT_VERSION in the Xcode project): `deno task bump`
 * raises it, with the app's version.
 *
 * The archive is built unsigned and signed when it's exported: signing it
 * as it's built wants a development profile, which Apple only makes for a
 * team with a device registered. An unsigned archive has no entitlements,
 * though, and the export keeps only those it finds, so the app is given
 * them first with a signature of no identity. (Without that, links to an
 * episode wouldn't open in the app.)
 */
import { join } from "@std/path";
import { ROOT } from "./build.ts";

const internal = Deno.args.includes("--internal");
const keep = Deno.args.includes("--keep");

const project = join(ROOT, "ios", "App");
// Under ios/App/build, which git ignores.
const out = join(project, "build");
const archive = join(out, "Bottlenose.xcarchive");
const exported = join(out, "export");

async function run(cmd: string, args: string[], cwd = ROOT): Promise<void> {
  const { success } = await new Deno.Command(cmd, { args, cwd }).spawn().status;
  if (!success) Deno.exit(1);
}

const pbxproj = await Deno.readTextFile(
  join(project, "App.xcodeproj", "project.pbxproj"),
);
const setting = (name: string) =>
  pbxproj.match(new RegExp(`${name} = ([^;]+);`))?.[1] ?? "";
const team = setting("DEVELOPMENT_TEAM");
if (!team) {
  console.error("No DEVELOPMENT_TEAM in the Xcode project.");
  Deno.exit(1);
}

await run("deno", ["task", "ios:sync"]);
await Deno.remove(out, { recursive: true }).catch(() => {});
await run("xcodebuild", [
  "archive",
  "-scheme",
  "App",
  "-configuration",
  "Release",
  "-destination",
  "generic/platform=iOS",
  "-archivePath",
  archive,
  "-derivedDataPath",
  join(out, "derived"),
  "-quiet",
  "CODE_SIGNING_ALLOWED=NO",
], project);

// The entitlements, without the comments codesign won't read past.
const entitlements = join(out, "App.entitlements");
await run("plutil", [
  "-convert",
  "xml1",
  "-o",
  entitlements,
  join(project, "App", "App.entitlements"),
]);
await run("codesign", [
  "--force",
  "--deep",
  "--sign",
  "-",
  "--entitlements",
  entitlements,
  join(archive, "Products", "Applications", "App.app"),
]);

const options = join(out, "ExportOptions.plist");
await Deno.writeTextFile(
  options,
  `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
	<key>method</key><string>app-store-connect</string>
	<key>destination</key><string>${keep ? "export" : "upload"}</string>
	<key>teamID</key><string>${team}</string>
	<key>signingStyle</key><string>automatic</string>
	<key>testFlightInternalTestingOnly</key><${internal}/>
</dict>
</plist>
`,
);
await run("xcodebuild", [
  "-exportArchive",
  "-archivePath",
  archive,
  "-exportOptionsPlist",
  options,
  "-exportPath",
  exported,
  "-allowProvisioningUpdates",
], project);

const version = setting("MARKETING_VERSION");
const build = setting("CURRENT_PROJECT_VERSION");
console.log(
  keep
    ? `\nBuilt version ${version} (build ${build}):\n${
      join(exported, "App.ipa")
    }`
    : `\nUploaded version ${version} (build ${build})${
      internal ? ", for internal testers only" : ""
    }. It appears in TestFlight once Apple has processed it.`,
);
