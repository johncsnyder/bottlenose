# Google Play listing

What to enter in the Play Console for Bottlenose. The graphics are beside this
file: `feature-graphic.png`, `icon-512.png` and `screenshots/`.

## Store listing

**App name** (30 characters at most)

Bottlenose: Podcast Player

**Short description** (80 at most)

Podcasts for your pod🐬. No account, no ads, no tracking.

**Full description** (4000 at most)

Bottlenose is a free and open-source podcast player. Podcasts for your pod🐬.

Discover and follow new podcasts. Stream episodes or download them to listen offline. No account, no ads, no tracking. Your data stays yours.

Bottlenose is in beta. If something doesn't work, or you'd like to see something added, open an issue on GitHub: https://github.com/johncsnyder/bottlenose/issues

**App category:** Music & Audio

**Tags:** Podcasts

**Website:** https://johncsnyder.github.io/bottlenose/

**Privacy policy:** https://johncsnyder.github.io/bottlenose/privacy.html

**Contact email:** required by Play, and shown publicly on the listing.

## App content

**Ads:** No, the app contains no ads.

**App access:** All functionality is available without special access (there is
no sign-in).

**Content rating questionnaire:** category "All other app types". No violence,
sexual content, profanity, drugs or gambling in the app itself. The app does
play content from the internet that it doesn't control (podcasts), which the
questionnaire asks about; users can't interact with or message each other, and
the app doesn't share their location.

**Target audience:** 18 and over is the simplest answer; choosing an age group
under 13 brings in the Families policy.

**News app:** No.

**Data safety**

- Does the app collect or share any of the required user data types? **No.**
- The app's requests go straight from the device to Apple's podcast directory
  and to podcast publishers' servers. Nothing is sent to the developer, and
  there are no analytics or advertising libraries. See the privacy policy.

**Foreground service permission** (`FOREGROUND_SERVICE_MEDIA_PLAYBACK`)

- Type: Media playback.
- Description:

      Bottlenose is a podcast player. While an episode is playing, a foreground service keeps the audio going when the user leaves the app or turns the screen off, and shows a media notification with play, pause and skip controls on the lock screen and in the notification shade. The service stops when playback is paused for 30 minutes or the player is emptied.

- Play may ask for a short video: start an episode, press Home, show the
  notification's controls, and lock the screen with the audio still playing.

## Release

Build the app bundle with `deno task android:bundle` and upload the `.aab` it
names to a release in the Play Console (Testing > Closed testing to begin with).
Each upload needs a higher version code, which `deno task bump` sees to.

**Release notes** for the first release:

    The first beta of Bottlenose on Google Play.
