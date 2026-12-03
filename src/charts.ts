/**
 * The shows under Explore: Apple's charts of the most popular podcasts,
 * overall and by category, for the user's country.
 *
 * A chart comes from the iTunes RSS feed generator, which lists shows
 * without their feeds, then one request to the iTunes lookup API for those.
 * Both are free, need no key, and send `Access-Control-Allow-Origin: *`.
 *
 * Charts are kept on the device and shown from there; one is fetched again
 * when its copy is over a day old (they change slowly). Offline, or if the
 * fetch fails, the old copy stays.
 */
import { signal } from "@preact/signals";
import { fromItunes, type ItunesPodcast } from "./directory.ts";
import type { Show } from "./shows.ts";
import * as store from "./store.ts";

/** Explore's categories, and each one's genre in Apple's charts. */
const GENRES: Record<string, number | undefined> = {
  "All": undefined,
  "News": 1489,
  "Comedy": 1303,
  "True crime": 1488,
  "Society": 1324,
  "Science": 1533,
  "Technology": 1318,
  "Business": 1321,
  "History": 1487,
  "Sports": 1545,
  "Health": 1512,
  "Arts": 1301,
  "TV & film": 1309,
  "Fiction": 1483,
  "Education": 1304,
  "Kids": 1305,
  "Music": 1310,
};
export const CHART_CATEGORIES: readonly string[] = Object.keys(GENRES);

/** Shows in a chart. */
const CHART_SIZE = 50;
/** A chart on the device is used as it is for this long. */
export const CHART_FRESH_MS = 24 * 60 * 60 * 1000;

/** The charts read so far, by category. */
export const charts = signal<ReadonlyMap<string, Show[]>>(new Map());
/** Categories whose chart is being fetched, or couldn't be. */
export const chartStatus = signal<ReadonlyMap<string, "loading" | "error">>(
  new Map(),
);

/** A chart as kept on the device. */
interface SavedChart {
  /** When it was fetched (ms). */
  at: number;
  shows: Show[];
}

/** An entry of the iTunes RSS feed generator's JSON. */
interface ChartEntry {
  id?: { attributes?: { "im:id"?: string } };
  summary?: { label?: string };
}

/** The ids of a chart's shows, in order, with each one's summary. */
export function chartEntries(
  body: unknown,
): { id: string; summary?: string }[] {
  const entry = (body as { feed?: { entry?: ChartEntry | ChartEntry[] } })
    ?.feed?.entry;
  // A chart of one show is that show, not a list of it.
  const list = Array.isArray(entry) ? entry : entry ? [entry] : [];
  return list.flatMap((e) => {
    const id = e.id?.attributes?.["im:id"];
    return id ? [{ id, summary: e.summary?.label?.trim() || undefined }] : [];
  });
}

/**
 * A chart's shows, in its order, from the lookup of their ids. Shows the
 * lookup doesn't return, or that have no feed, are left out.
 */
export function chartShows(
  entries: { id: string; summary?: string }[],
  found: ItunesPodcast[],
): Show[] {
  const byId = new Map(found.map((r) => [String(r.collectionId), r]));
  return entries.flatMap(({ id, summary }) => {
    const result = byId.get(id);
    const show = result && fromItunes(result);
    return show ? [{ ...show, blurb: summary }] : [];
  });
}

/**
 * The country whose charts to show: the region of the device's language
 * ("en-GB"), or the US when it doesn't say.
 */
export function chartCountry(language: string | undefined): string {
  const region = language?.match(/[-_]([A-Za-z]{2})\b/)?.[1];
  return region?.toLowerCase() ?? "us";
}

async function json(url: string): Promise<unknown> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Request failed (${res.status})`);
  return res.json();
}

async function fetchChart(country: string, category: string): Promise<Show[]> {
  const genre = GENRES[category];
  const entries = chartEntries(
    await json(
      `https://itunes.apple.com/${country}/rss/toppodcasts/limit=${CHART_SIZE}${
        genre ? `/genre=${genre}` : ""
      }/json`,
    ),
  );
  if (!entries.length) return [];
  const ids = entries.map((e) => e.id).join(",");
  const found = await json(
    `https://itunes.apple.com/lookup?entity=podcast&country=${country}&id=${ids}`,
  ) as { results?: ItunesPodcast[] };
  return chartShows(entries, found.results ?? []);
}

const chartKey = (country: string, category: string) =>
  `chart:${country}:${category}`;

function setStatus(category: string, status?: "loading" | "error"): void {
  const next = new Map(chartStatus.value);
  if (status) next.set(category, status);
  else next.delete(category);
  chartStatus.value = next;
}

function setChart(category: string, shows: Show[]): void {
  charts.value = new Map(charts.value).set(category, shows);
}

/**
 * Brings a category's chart into `charts` from the device, if it's there
 * and not in already. Returns the device's copy.
 */
async function readChart(
  country: string,
  category: string,
): Promise<SavedChart | undefined> {
  const saved = await store.get<SavedChart>(chartKey(country, category))
    .catch(() => undefined);
  if (saved && !charts.value.has(category)) setChart(category, saved.shows);
  return saved;
}

/**
 * Brings in the device's copy of a category's chart, without asking Apple
 * for it: the app waits for this before it draws anything, so that the
 * Shows tab opens with Explore in place.
 */
export async function loadSavedChart(category: string): Promise<void> {
  if (!(category in GENRES)) return;
  await readChart(chartCountry(globalThis.navigator?.language), category);
}

/** Categories being loaded, so a chart isn't asked for twice at once. */
const loading = new Set<string>();

/**
 * Brings a category's chart into `charts`: from the device, and from Apple
 * when the device has none or its copy is old.
 */
export async function loadChart(category: string): Promise<void> {
  if (!(category in GENRES) || loading.has(category)) return;
  loading.add(category);
  try {
    const preferred = chartCountry(globalThis.navigator?.language);
    const saved = await readChart(preferred, category);
    if (saved && Date.now() - saved.at < CHART_FRESH_MS) return;

    if (!charts.value.has(category)) setStatus(category, "loading");
    let shows = await fetchChart(preferred, category).catch((err) => {
      // Not every country has a chart: the US's will do.
      if (preferred === "us") throw err;
      return [];
    });
    if (!shows.length && preferred !== "us") {
      shows = await fetchChart("us", category);
    }
    setChart(category, shows);
    setStatus(category);
    void store.set<SavedChart>(chartKey(preferred, category), {
      at: Date.now(),
      shows,
    });
  } catch (err) {
    console.warn("Chart failed to load", category, err);
    // An old chart is better than none: only say so if there's nothing.
    setStatus(category, charts.value.has(category) ? undefined : "error");
  } finally {
    loading.delete(category);
  }
}
