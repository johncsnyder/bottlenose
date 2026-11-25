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
- `src/audio_stream.ts`: streams MP3s in byte-range chunks (Media Source
  Extensions), buffering a few seconds ahead
- `src/audio_cache.ts`: on-device LRU cache of audio chunks (IndexedDB)
- `src/mp3.ts`: MP3 header parsing (audio start, duration)
- `src/fade.ts`: 10 ms fade in/out on play and pause, to avoid clicks
- `src/state.ts`: app state as `@preact/signals`
- `src/episodes.ts`: episode model, sample feed, filtering and grouping
- `src/shows.ts`: show model, sample library and featured list
- `src/directory.ts`: podcast search via the iTunes Search API (no key)
- `src/store.ts`: IndexedDB key/value store for user state and data
- `src/sw.ts`: service worker (offline app-shell cache)
- `public/`: static assets copied into `dist/` as-is
- `public/theme.css`: generated Material 3 colors (see `deno task theme`)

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
