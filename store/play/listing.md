# Google Play listing

What to enter in the Play Console for Bottlenose. The graphics are beside this
file: `feature-graphic.png`, `icon-512.png` and `screenshots/`.

## Store listing

**App name** (30 characters at most)

    Bottlenose: Podcast Player

**Short description** (80 at most)

    A free, open-source podcast player. No account, no ads, no tracking.

**Full description** (4000 at most)

    Bottlenose is a free and open-source podcast player, named for the dolphin that never goes anywhere without its pod.

    It does one thing: plays the shows you follow, without getting in the way. There is no account to create, no advertising, and nothing that watches what you listen to. Everything stays on your phone.

    FIND SHOWS
    • Search for any podcast by name, topic or host
    • Browse the charts in Explore, overall or by category
    • Follow a show and its new episodes arrive in your Inbox

    KEEP UP
    • One Inbox for new episodes from all your shows, newest first
    • Filter it to what's unplayed, downloaded or archived
    • Archive what you're done with, or select several episodes at once
    • Search the Inbox

    LISTEN
    • Line episodes up in a queue and drag them into order
    • Download episodes to listen offline
    • Play at 0.8× to 2× speed
    • Skip back 10 seconds or forward 30
    • Controls on the lock screen, in the notification shade and on your headphones
    • Keeps playing with the screen off, and remembers where you stopped

    YOURS
    • No account, no sign-in
    • No ads and no analytics
    • Light and dark themes that follow your phone
    • Open source under the MIT licence: github.com/johncsnyder/bottlenose

    Bottlenose is in beta. If something doesn't work, or you'd like to see something added, open an issue on GitHub.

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
