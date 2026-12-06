/** The app's colors: light, dark, or whichever the device is set to. */
export type Theme = "system" | "light" | "dark";

const THEMES: { id: Theme; label: string }[] = [
  { id: "system", label: "System" },
  { id: "light", label: "Light" },
  { id: "dark", label: "Dark" },
];

/**
 * More screen: the app's settings, in sections. Appearance: light or dark,
 * or as the device is set. Playback: whether ads are looked for, and skipped. Downloads: whether what's queued
 * is downloaded, and whether archiving an episode removes its download. Refresh: how often the app refreshes by itself. Notifications: whether new episodes are told of. Your data: the ways to Backup & restore and to OPML import & export.
 * About:
 * the app, which version of it this is, and the way to its debug log.
 */
export function MoreScreen(
  {
    version,
    beta = false,
    theme,
    onTheme,
    autoDownload,
    onAutoDownload,
    autoDownloadWifi,
    onAutoDownloadWifi,
    removeOnArchive,
    onRemoveOnArchive,
    refreshEvery,
    refreshChoices,
    onRefreshEvery,
    notices,
    onNotices,
    detectAds,
    onDetectAds,
    skipAds,
    onSkipAds,
    onOpenBackup,
    onOpenOpml,
    onOpenDebugLog,
  }: {
    /** The app's version, as "1.2.3". */
    version: string;
    /** This version is a beta. */
    beta?: boolean;
    theme: Theme;
    onTheme: (theme: Theme) => void;
    /** Episodes are downloaded as they're added to the queue. */
    autoDownload: boolean;
    onAutoDownload: (on: boolean) => void;
    /**
     * And only on Wi-Fi. Leave unset where the kind of connection can't be
     * told: the switch isn't shown.
     */
    autoDownloadWifi?: boolean;
    onAutoDownloadWifi?: (on: boolean) => void;
    /** Archiving an episode removes its download from the device. */
    removeOnArchive: boolean;
    onRemoveOnArchive: (on: boolean) => void;
    /** How often the app refreshes by itself, in minutes (0: never). */
    refreshEvery: number;
    /** The choices for that, in order. */
    refreshChoices: readonly { minutes: number; label: string }[];
    onRefreshEvery: (minutes: number) => void;
    /**
     * New episodes are told of, with a notification. Leave unset where there
     * are none to turn on (in a browser): the switch isn't shown.
     */
    notices?: boolean;
    onNotices?: (on: boolean) => void;
    /** Downloaded episodes are looked through for ads. */
    detectAds: boolean;
    onDetectAds: (on: boolean) => void;
    /**
     * Playback passes over the ads found in downloaded episodes. (Out of
     * use while ads aren't detected.)
     */
    skipAds: boolean;
    onSkipAds: (on: boolean) => void;
    /** Opens Backup & restore. */
    onOpenBackup: () => void;
    /** Opens OPML import & export. */
    onOpenOpml: () => void;
    /** Opens the debug log: what has gone wrong since the app was opened. */
    onOpenDebugLog: () => void;
  },
) {
  return (
    <>
      <header class="screen-header">
        <h1>More</h1>
      </header>
      <main class="more">
        <section aria-labelledby="appearance-h">
          <div class="group-heading">
            <h2 id="appearance-h">Appearance</h2>
          </div>
          <div class="more-card">
            <div class="more-row first">
              <span class="more-row-label" id="theme-label">Theme</span>
              <div
                class="theme-options"
                role="radiogroup"
                aria-labelledby="theme-label"
              >
                {THEMES.map((t) => (
                  <button
                    type="button"
                    key={t.id}
                    class={theme === t.id ? "chip selected" : "chip"}
                    role="radio"
                    aria-checked={theme === t.id}
                    onClick={() => onTheme(t.id)}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>
        <section aria-labelledby="playback-h">
          <div class="group-heading">
            <h2 id="playback-h">Playback</h2>
          </div>
          <div class="more-card">
            <label class="more-row first more-switch">
              <span class="more-row-text">
                <span class="more-row-label">Auto-detect ads</span>
                <span class="more-row-detail">In downloaded episodes.</span>
              </span>
              <span class="switch">
                <input
                  type="checkbox"
                  checked={detectAds}
                  onChange={(ev) => onDetectAds(ev.currentTarget.checked)}
                />
                <span />
              </span>
            </label>
            <label
              class={detectAds
                ? "more-row more-switch"
                : "more-row more-switch off"}
            >
              <span class="more-row-label">Auto-skip ads</span>
              <span class="switch">
                <input
                  type="checkbox"
                  checked={skipAds && detectAds}
                  disabled={!detectAds}
                  onChange={(ev) => onSkipAds(ev.currentTarget.checked)}
                />
                <span />
              </span>
            </label>
          </div>
        </section>
        <section aria-labelledby="downloads-h">
          <div class="group-heading">
            <h2 id="downloads-h">Downloads</h2>
          </div>
          <div class="more-card">
            <label class="more-row first more-switch">
              <span class="more-row-label">Auto-download queued episodes</span>
              <span class="switch">
                <input
                  type="checkbox"
                  checked={autoDownload}
                  onChange={(ev) => onAutoDownload(ev.currentTarget.checked)}
                />
                <span />
              </span>
            </label>
            {autoDownloadWifi !== undefined && (
              <label
                class={autoDownload
                  ? "more-row more-switch"
                  : "more-row more-switch off"}
              >
                <span class="more-row-label">Auto-download only on Wi-Fi</span>
                <span class="switch">
                  <input
                    type="checkbox"
                    checked={autoDownloadWifi && autoDownload}
                    disabled={!autoDownload}
                    onChange={(ev) =>
                      onAutoDownloadWifi?.(ev.currentTarget.checked)}
                  />
                  <span />
                </span>
              </label>
            )}
            <label class="more-row more-switch">
              <span class="more-row-label">
                Remove downloads when archiving
              </span>
              <span class="switch">
                <input
                  type="checkbox"
                  checked={removeOnArchive}
                  onChange={(ev) => onRemoveOnArchive(ev.currentTarget.checked)}
                />
                <span />
              </span>
            </label>
          </div>
        </section>
        <section aria-labelledby="refresh-h">
          <div class="group-heading">
            <h2 id="refresh-h">Refresh</h2>
          </div>
          <div class="more-card">
            <label class="more-row first more-choice">
              <span class="more-row-label">Background refresh</span>
              <select
                value={String(refreshEvery)}
                onChange={(ev) =>
                  onRefreshEvery(Number(ev.currentTarget.value))}
              >
                {refreshChoices.map((c) => (
                  <option key={c.minutes} value={String(c.minutes)}>
                    {c.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </section>
        {notices !== undefined && (
          <section aria-labelledby="notices-h">
            <div class="group-heading">
              <h2 id="notices-h">Notifications</h2>
            </div>
            <div class="more-card">
              <label class="more-row first more-switch">
                <span class="more-row-label">New episodes</span>
                <span class="switch">
                  <input
                    type="checkbox"
                    checked={notices}
                    onChange={(ev) => onNotices?.(ev.currentTarget.checked)}
                  />
                  <span />
                </span>
              </label>
            </div>
          </section>
        )}
        <section aria-labelledby="data-h">
          <div class="group-heading">
            <h2 id="data-h">Your data</h2>
          </div>
          <div class="more-card">
            <button
              type="button"
              class="more-row first more-link"
              onClick={onOpenBackup}
            >
              <span class="more-row-label">Backup &amp; restore</span>
              <i aria-hidden="true">chevron_right</i>
            </button>
            <button
              type="button"
              class="more-row more-link"
              onClick={onOpenOpml}
            >
              <span class="more-row-label">OPML import &amp; export</span>
              <i aria-hidden="true">chevron_right</i>
            </button>
          </div>
        </section>
        <section aria-labelledby="about-h">
          <div class="group-heading">
            <h2 id="about-h">About</h2>
          </div>
          <div class="more-card">
            <div class="about-app">
              <span class="about-app-icon" aria-hidden="true" />
              <div class="about-app-text">
                <div class="about-app-name">Bottlenose</div>
                <div class="about-app-tagline">
                  A free and open-source podcast player
                </div>
              </div>
            </div>
            <dl class="more-rows">
              <div class="more-row">
                <dt>Version</dt>
                <dd>
                  <span class="version-number">{version}</span>
                  {beta && <span class="version-beta">Beta</span>}
                </dd>
              </div>
            </dl>
            <button
              type="button"
              class="more-row more-link"
              onClick={onOpenDebugLog}
            >
              <span class="more-row-label">Debug log</span>
              <i aria-hidden="true">chevron_right</i>
            </button>
          </div>
        </section>
      </main>
    </>
  );
}
