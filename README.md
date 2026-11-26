# Bottlenose

Static, offline-capable web app (PWA) for Android. Built with Deno + TypeScript;
tools are managed by mise.

```sh
mise install        # installs Deno and ngrok
deno task dev       # build + serve on :8000, rebuild on change
deno task dev:mobile  # same, plus an ngrok HTTPS tunnel for testing on a phone
deno task build     # production build into dist/
deno task serve     # serve dist/
deno task theme '#4FD1C5'  # regenerate public/theme.css from a seed color
deno task check     # type-check, lint, fmt check
deno task test
```

- `src/main.tsx`: app entry (mounts the Preact app)
- `src/app.tsx`: app shell (current screen, mini player, bottom nav)
- `src/inbox.tsx`: Inbox screen
- `src/shows_screen.tsx`: Shows tab and its "Featured" page
- `src/show_detail.tsx`: show page (description, subscribe, episode list)
- `src/feed.ts`: loads a show's RSS feed in the browser (description, episodes)
- `src/show_art.tsx`: show artwork (cover image over a monogram placeholder)
- `src/icons.tsx`: custom SVG icons from the design (Now Playing transport)
- `src/nav.ts`: history entries so Android back closes in-app views
- `src/now_playing.tsx`: full-screen Now Playing view
- `src/player.ts`: playback state and controls, driving one `<audio>` element
  (sample episodes have no audio, so theirs is simulated)
- `src/audio_stream.ts`: plays MP3s from the on-device cache (Media Source
  Extensions), downloading in order up to a few seconds past the position
- `src/audio_cache.ts`: on-device cache of episode audio (IndexedDB), evicting
  least recently played episodes
- `src/net.ts`: requests to podcast hosts (native in the Android app, `fetch` in
  a browser)
- `src/mp3.ts`: MP3 header parsing (audio start, duration)
- `src/state.ts`: app state as `@preact/signals`
- `src/library.ts`: subscribing, saving subscribed shows' episode lists for
  offline use, refreshing feeds, and downloading episodes
- `src/episodes.ts`: episode model, sample feed, filtering and grouping
- `src/shows.ts`: show model, sample library and featured list
- `src/directory.ts`: podcast search via the iTunes Search API (no key)
- `src/store.ts`: IndexedDB key/value store for user state and data
- `src/sw.ts`: service worker (offline app-shell cache)
- `public/`: static assets copied into `dist/` as-is
- `public/theme.css`: generated Material 3 colors (see `deno task theme`)

## Android app

The same web app also runs as a native Android app, wrapped with
[Capacitor](https://capacitorjs.com). Native code isn't bound by the browser's
cross-origin rules, so it can download any episode for offline listening.

```sh
deno task android:sync  # build dist/ and copy it into the Android project
deno task android:run   # same, then build, install and launch on a device
deno task android:emulator  # start the emulator (leave it running, then android:run)
```

`android:emulator` starts the `Medium_Phone_API_37.0` virtual device from
Android Studio's SDK (`~/Library/Android/sdk`); create it in Android Studio's
Device Manager if it's missing.

Building needs JDK 21 and the Android SDK (platform 36). `android/` is the
generated Gradle project (open it in Android Studio if you like);
`capacitor.config.json` holds the app id and name. `package.json` exists only so
the Capacitor CLI can find its plugins: dependencies are still installed by
Deno.

## UI

[Preact](https://preactjs.com) with [Beer CSS](https://www.beercss.com)
(Material Design 3). Beer is vendored from `node_modules` into
`dist/vendor/beercss/` at build time and precached by the service worker, so the
app never depends on a CDN. Components are plain HTML elements and classes
(`<article class="round">`, `<nav class="bottom">`, `<i>home</i>` for
[Material Symbols](https://fonts.google.com/icons)); see the
[Beer CSS docs](https://www.beercss.com). The look follows the "Bottlenose"
Claude Design artifact: dark colors are set exactly in `scripts/theme.ts`, and
Inter and Space Grotesk are self-hosted from `@fontsource-variable`.

- `scripts/`: build and dev tooling

## Testing on a phone

`deno task dev:mobile` starts an ngrok tunnel and prints its public `https://…`
URL with a QR code to scan. When the app is opened on your computer, it also
shows an "Open on phone" button that links to a QR code page (`/__dev/qr`). The
button is dev-only: it doesn't appear through the tunnel or in builds. Service
workers and "Add to Home screen" need HTTPS, which the tunnel provides. One-time
setup: create a free ngrok account, then `ngrok config add-authtoken <token>`
(token at https://dashboard.ngrok.com/get-started/your-authtoken). On the free
plan, ngrok shows a warning page on first visit; tap "Visit Site".
