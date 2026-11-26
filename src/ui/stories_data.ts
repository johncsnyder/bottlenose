/** Sample shows for stories. */
import { getShow, type Show } from "../shows.ts";

export const SHOW: Show = getShow("pocket-science")!;
export const LONG_NAME_SHOW: Show = getShow("night-shift")!;

const cover =
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="#f4b740"/><circle cx="5" cy="5" r="3" fill="#7a2e3b"/></svg>`;

/** A show with a cover image (inline, so stories work offline). */
export const SHOW_WITH_COVER: Show = {
  ...SHOW,
  artworkUrl: `data:image/svg+xml,${encodeURIComponent(cover)}`,
};

/** A show whose cover image fails to load, leaving the monogram. */
export const SHOW_WITH_BROKEN_COVER: Show = {
  ...SHOW,
  artworkUrl: "data:image/png;base64,broken",
};
