/**
 * More screen: the app's settings, in sections. So far just About: the app,
 * and which version of it this is.
 */
export function MoreScreen(
  { version, beta = false }: {
    /** The app's version, as "1.2.3". */
    version: string;
    /** This version is a beta. */
    beta?: boolean;
  },
) {
  return (
    <>
      <header class="screen-header">
        <h1>More</h1>
      </header>
      <main class="more">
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
          </div>
        </section>
      </main>
    </>
  );
}
