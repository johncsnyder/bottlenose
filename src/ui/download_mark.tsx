/**
 * Whether an episode's audio is on the device, small enough to sit in a line
 * of text: a tick on a grey disc once it's downloaded, as on the Inbox, or,
 * while it downloads, how far it has got as a percentage in the accent color
 * (greyed while it waits its turn, with no `progress` yet). Nothing for an
 * episode that is neither.
 */
export function DownloadMark(
  { saved, progress, pending = false }: {
    /** Its audio is on the device. */
    saved: boolean;
    /** Fraction downloaded, 0..1, while a download is running. */
    progress?: number;
    /** Waiting for other downloads to finish before its own starts. */
    pending?: boolean;
  },
) {
  if (saved) {
    return (
      <span class="downloaded-mark" role="img" aria-label="Downloaded">
        <i aria-hidden="true">check</i>
      </span>
    );
  }
  if (progress === undefined && !pending) return null;
  const percent = Math.round((progress ?? 0) * 100);
  return (
    <span
      class={progress === undefined
        ? "download-percent pending"
        : "download-percent"}
      role="img"
      aria-label={progress === undefined
        ? "Waiting to download"
        : `Downloading ${percent}%`}
    >
      <i aria-hidden="true">downloading</i>
      {percent}%
    </span>
  );
}
