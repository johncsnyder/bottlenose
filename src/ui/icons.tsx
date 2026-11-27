/**
 * Custom SVG icons from the "Bottlenose" design's Now Playing screen, for the
 * glyphs Material Symbols doesn't match. They draw in `currentColor`.
 */

/** Speedometer, for the playback speed button. */
export const SpeedIcon = () => (
  <svg
    aria-hidden="true"
    width="26"
    height="26"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2.6"
    stroke-linecap="round"
  >
    <path d="M5 18.5a9 9 0 1 1 14 0" />
    <path d="M12 14.5l4.2-4.7" />
  </svg>
);

export const RewindIcon = () => (
  <svg
    aria-hidden="true"
    width="30"
    height="26"
    viewBox="0 0 26 22"
    fill="currentColor"
  >
    <path d="M12 2.5v17L1 11z" />
    <path d="M25 2.5v17L14 11z" />
  </svg>
);

export const FastForwardIcon = () => (
  <svg
    aria-hidden="true"
    width="30"
    height="26"
    viewBox="0 0 26 22"
    fill="currentColor"
  >
    <path d="M1 2.5v17L12 11z" />
    <path d="M14 2.5v17L25 11z" />
  </svg>
);

export const SkipNextIcon = () => (
  <svg
    aria-hidden="true"
    width="26"
    height="26"
    viewBox="0 0 24 24"
    fill="currentColor"
  >
    <path d="M4 3v18l13-9z" />
    <rect x="17.5" y="3" width="3" height="18" rx="0.5" />
  </svg>
);

/** "Zzz", for the sleep timer. */
export const SleepIcon = () => (
  <svg
    aria-hidden="true"
    width="24"
    height="22"
    viewBox="0 0 26 22"
    fill="none"
    stroke="currentColor"
    stroke-width="2.4"
    stroke-linecap="round"
    stroke-linejoin="round"
  >
    <path d="M2 12h6l-6 7h6" />
    <path d="M11 8h5l-5 6h5" />
    <path d="M19 3h5l-5 6h5" />
  </svg>
);
