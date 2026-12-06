<p align="center">
  <img src="store/play/feature-graphic.png" alt="Bottlenose: podcasts for your pod. Free and open source." width="720">
</p>

# Bottlenose

A free and open-source podcast player for Android, iOS and the web. No account,
no ads, no tracking.

Named for the bottlenose dolphin, which never goes anywhere without its pod.

<p align="center">
  <img src="store/play/screenshots/1-inbox.png" alt="The Inbox, listing new episodes" width="230">
  <img src="store/play/screenshots/2-now-playing.png" alt="Now Playing" width="230">
  <img src="store/play/screenshots/4-shows.png" alt="The Shows tab, with Explore and your shows" width="230">
</p>

## What it does

- **Shows:** search the podcast directory, or explore the most popular shows by
  category, and subscribe.
- **Inbox:** new episodes from your shows, with filters, search, favorites and
  an archive.
- **Queue:** line episodes up to play next or last, and drag them into order.
- **Playback:** speeds from 0.8× to 2×, skip back and forward, a sleep timer,
  and lock-screen controls with playback that carries on in the background.
- **Downloads:** save episodes to listen offline, by hand or as they're queued.
- **Ads:** the ads a host has inserted into a downloaded episode are found,
  marked on the timeline, and skipped if you choose.
- **Notifications:** of new episodes, show by show (in the apps).
- **Sharing:** a link to an episode opens it in Bottlenose.
- **Your data:** back up and restore everything, or move subscriptions between
  apps with OPML.

## Get it

- **Web:** a beta is at https://johncsnyder.github.io/bottlenose/. It can be
  installed to the home screen and works offline.
- **Android:** each version's APK is a
  [GitHub release](https://github.com/johncsnyder/bottlenose/releases). The app
  is also on Google Play, in closed testing.
- **iOS:** build it from source; see [iOS](#ios).

Bottlenose is in beta. If something doesn't work, or you'd like to see something
added, [open an issue](https://github.com/johncsnyder/bottlenose/issues).

## How it's built

It is one web app, written in TypeScript with [Preact](https://preactjs.com) and
built with [Deno](https://deno.com). The same build runs in a browser as an
installable, offline-capable web app, and as native Android and iOS apps wrapped
with [Capacitor](https://capacitorjs.com).

There is no server. The app's requests go straight from the device to Apple's
podcast directory and to podcast publishers, and everything it knows is kept on
the device.

| Where      | What's there                                                 |
| ---------- | ------------------------------------------------------------ |
| `src/`     | The app: its state, playback, feeds, downloads and ad finder |
| `src/ui/`  | Its components, each with stories for Storybook              |
| `public/`  | The page, styles, icons and drawings                         |
| `scripts/` | The build, the dev server and the release tasks              |
| `android/` | The Android project                                          |
| `ios/`     | The iOS project                                              |
| `store/`   | What goes in the stores beside the app                       |

## Development

### Setup

Tools are managed by [mise](https://mise.jdx.dev). On a Mac, install it with
Homebrew, then let it install the required tools:

```sh
brew install mise
mise install
```

That is everything needed for the web app. Dependencies are fetched by Deno the
first time a task runs. The [Android](#android) and [iOS](#ios) apps each need a
little more.

### Tasks

Everything runs through `deno task`:

```sh
deno task dev        # build, serve on localhost:8000, rebuild on change
deno task dev:mobile # same, plus an HTTPS tunnel and a QR code for a phone
deno task storybook  # the components, on localhost:6006
deno task check      # type-check, lint and format check
deno task test
deno task build      # production build into dist/
```

`dev:mobile` needs a free [ngrok](https://ngrok.com) account and its auth token:
`ngrok config add-authtoken <token>`. Installing to the home screen and offline
support need HTTPS, which the tunnel provides.

When something goes wrong on a phone, More has a debug log: the errors and
warnings since the app was opened.

## Web

Pushing to `main` publishes the web beta to GitHub Pages.

A browser only lets a page read from hosts that allow cross-origin requests, and
many podcast hosts don't. So the web version has limits the apps don't:

- Some shows won't list their episodes.
- Some episodes can be played but not downloaded.
- There are no notifications of new episodes.

The Android and iOS apps make their requests through native code, which has no
such limit.

## Android

The Android app needs [Android Studio](https://developer.android.com/studio),
for the Android SDK and an emulator:

```sh
brew install --cask android-studio
```

Open Android Studio once to let it install the SDK, then create a virtual device
in its Device Manager. Start it, then build, install and launch the app:

```sh
deno task android:emulator  # leave running
deno task android:run
```

`android:emulator` starts a device by name, so either name yours to match the
task in `deno.json` or edit the task. A real phone with USB debugging turned on
works too.

Pushing a new version to `main` builds the app, signs it and publishes the APK
as a [GitHub release](https://github.com/johncsnyder/bottlenose/releases). The
signing key is kept in the repository's secrets; see
`.github/workflows/android.yml`.

Google Play takes an app bundle instead of an APK. Build one, signed with the
same key, and upload it in the Play Console:

```sh
deno task android:bundle
```

What goes in the Play Console beside it (the listing's text, graphics and
screenshots) is in `store/play/`.

## iOS

The iOS app needs a Mac with [Xcode](https://developer.apple.com/xcode/). Build,
install and launch it in a simulator, or on an iPhone that's plugged in:

```sh
deno task ios:run
```

To send a build to App Store Connect, for TestFlight:

```sh
deno task ios:upload              # for any testers
deno task ios:upload --internal   # for internal testers only
deno task ios:upload --keep       # build and sign, but don't upload
```

Xcode has to be signed in to the Apple account of the team the project names
(Settings > Accounts): it makes the certificate and profile the upload is signed
with. Each upload needs a higher build number than the last, which
`deno task bump` sees to.

## Releasing

The app's version is in `src/version.ts` and is shown on the More screen. Raise
it before publishing a new version:

```sh
deno task bump        # 0.1.0 -> 0.1.1; or: deno task bump minor, bump major
```

That also updates the Android and iOS projects' versions, and raises the Android
version code and the iOS build number by one.

Then, for each place the app is published:

- **Web:** push to `main`.
- **Android, GitHub release:** push to `main`; a version that hasn't been
  released yet is built and published.
- **Android, Google Play:** `deno task android:bundle`, and upload the bundle.
- **iOS:** `deno task ios:upload`.

## Links to episodes

Sharing an episode gives a link to it under the web version's address:

```
https://johncsnyder.github.io/bottlenose/episode/?s=<show>&e=<episode>
```

There is no server to look an episode up on, so the link itself says where to
find it: the show's id in the podcast directory (or its feed, for a show the
directory doesn't have), and the episode's id in that show's feed.

Opened in a browser, the link opens the episode's page in the web version. On a
phone with the Android or iOS app installed, it opens in the app. Either way
nothing is subscribed to; and if the episode has gone from the feed, its show's
page opens in its place.

For the apps to open these links, the site has to say which apps may, in
`.well-known/assetlinks.json` (Android) and
`.well-known/apple-app-site-association` (iOS).

Those two files are served from the root of `johncsnyder.github.io`, so they
live in the
[johncsnyder.github.io](https://github.com/johncsnyder/johncsnyder.github.io)
repository, not this one. A new signing key or Apple team has to be added there.

## License

[MIT](LICENSE).
