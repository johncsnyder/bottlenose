/** A tab that isn't built yet. */
export function PlaceholderScreen({ title }: { title: string }) {
  return (
    <>
      <header class="screen-header">
        <h1>{title}</h1>
      </header>
      <main class="episode-list">
        <p class="empty">Coming soon.</p>
      </main>
    </>
  );
}
