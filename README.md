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
deno task storybook # component explorer on :6006 (see "Storybook")
deno task check     # type-check, lint, fmt check
deno task test
```

- `src/main.tsx`: app entry (mounts the Preact app)
- `src/app.tsx`, `inbox.tsx`, `shows_tab.tsx`, `show_detail.tsx`,
  `episode_detail.tsx`, `now_playing.tsx`: the app's side of each screen. They
  hold no markup: each reads app state (signals, plus local state such as the
  sort order), and passes it with callbacks to a component in `src/ui/`
- `src/artwork.ts`: loads cover thumbnails ahead of showing them, so search
  results wait for their artwork
- `src/artwork_cache.ts`: keeps subscribed shows' covers on the device, so they
  show offline
- `src/share.ts`: shares an episode through the system share sheet
- `src/feed.ts`: loads a show's RSS feed in the browser (description, episodes)
- `src/ui/`: everything that is drawn. Components here are plain functions of
  their props: no hooks, signals or app state (`ui_test.ts` checks their
  imports). Each has stories in `*.stories.tsx` (see "Storybook")
  - `*_screen.tsx`: whole screens (Inbox, Shows, Explore, a show's page, an
    episode's page, Now Playing, placeholder)
  - `episode_row.tsx`, `episode_item.tsx`: an episode in the Inbox and on a
    show's page
  - `episode_menu.tsx`: the sheet of actions behind an Inbox row's "more" button
    (play, save for offline, share, archive)
  - `selection_menu.tsx`: the sheet of actions for several selected episodes
  - `long_press.ts`: press-and-hold detection (starts a selection)
  - `show_row.tsx`: a show in a list (Explore, search results)
  - `mini_player.tsx`, `bottom_nav.tsx`: the bars pinned below a screen
  - `transport_controls.tsx`: Now Playing's row of playback controls (speed,
    skips, play/pause, next)
  - `show_art.tsx`: show artwork (cover image over a monogram placeholder)
  - `hero_art.tsx`: the large Now Playing cover
  - `icons.tsx`: custom SVG icons from the design (Now Playing transport)
  - `play_button.tsx`: round play/pause toggle
  - `subscribe_button.tsx`: round subscribe toggle
  - `chips.tsx`: single-choice chip row (Inbox filters, Explore categories)
  - `expandable_text.tsx`: text clamped to three lines with "Show more"
  - `progress_mini.tsx`: small played-progress bar
- `src/nav.ts`: history entries so Android back closes in-app views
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

## Storybook

[Storybook](https://storybook.js.org) shows the components and screens in
`src/ui/` on their own, in each of their states.

```sh
deno task storybook        # http://localhost:6006
deno task storybook:build  # static site in storybook-static/
```

Stories sit beside their component (`src/ui/play_button.stories.tsx`), grouped
as Components, Screens and App. They use the app's real stylesheets (Beer CSS,
`theme.css`, `styles.css`), which `.storybook/main.ts` serves and
`.storybook/preview-head.html` links, so a component looks as it does in the
app. The toolbar's theme menu switches between light and dark.

A story stands in for the app: its args are the component's props, and where a
control should respond (a chip, the play button, a subscribe toggle), the
story's `render` updates the args with Storybook's `useArgs`, so the Controls
panel follows along. Other callbacks are logged in the Actions panel. Sample
data is in `stories_data.ts`. Some styles only apply inside a parent from the
app; `stories_frame.tsx` has decorators for those, including a phone-sized
`#app` for screens.

Storybook runs on Vite, which is used for nothing else: the app is still bundled
by `deno bundle`. Deno warns at startup that `@storybook/preact` wants Preact
10; it works with Preact 11. `.storybook/preview.tsx` replaces that package's
render function, which rebuilt a story's DOM on every change of its args.

## Testing on a phone

`deno task dev:mobile` starts an ngrok tunnel and prints its public `https://…`
URL with a QR code to scan. When the app is opened on your computer, it also
shows an "Open on phone" button that links to a QR code page (`/__dev/qr`). The
button is dev-only: it doesn't appear through the tunnel or in builds. Service
workers and "Add to Home screen" need HTTPS, which the tunnel provides. One-time
setup: create a free ngrok account, then `ngrok config add-authtoken <token>`
(token at https://dashboard.ngrok.com/get-started/your-authtoken). On the free
plan, ngrok shows a warning page on first visit; tap "Visit Site".

## Web beta

Every push to `main` builds the web version and publishes it to GitHub Pages at
https://johncsnyder.github.io/bottlenose/ (`.github/workflows/pages.yml`). In a
browser the app only reaches podcast hosts that allow cross-origin requests, so
some shows won't load or download there; the Android app has no such limit.

## License

[MIT](LICENSE)
