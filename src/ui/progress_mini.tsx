/**
 * Small bar showing how much of an episode has been played. Decorative: the
 * text beside it ("9 min left") says the same.
 */
export function ProgressMini({ progress }: { progress: number }) {
  return (
    <span class="progress-mini" aria-hidden="true">
      <span style={{ width: `${Math.round(progress * 100)}%` }} />
    </span>
  );
}
