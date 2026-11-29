import { assertEquals } from "@std/assert";
import { chartCountry, chartEntries, chartShows } from "./charts.ts";

const entry = (id: string, summary?: string) => ({
  id: {
    label: `https://podcasts.apple.com/id${id}`,
    attributes: { "im:id": id },
  },
  summary: summary === undefined ? undefined : { label: summary },
});

Deno.test("chartEntries reads the ids and summaries in order", () => {
  const body = { feed: { entry: [entry("2", " Second. "), entry("1")] } };
  assertEquals(chartEntries(body), [
    { id: "2", summary: "Second." },
    { id: "1", summary: undefined },
  ]);
});

Deno.test("chartEntries copes with one entry, none, and nonsense", () => {
  assertEquals(chartEntries({ feed: { entry: entry("7") } }), [
    { id: "7", summary: undefined },
  ]);
  assertEquals(chartEntries({ feed: {} }), []);
  assertEquals(chartEntries({ feed: { entry: [{ id: {} }] } }), []);
  assertEquals(chartEntries(null), []);
});

Deno.test("chartShows keeps the chart's order and drops shows without a feed", () => {
  const found = [
    { collectionId: 1, collectionName: "One", feedUrl: "https://one/feed" },
    { collectionId: 2, collectionName: "Two", feedUrl: "https://two/feed" },
    { collectionId: 3, collectionName: "No feed" },
  ];
  const shows = chartShows(
    [{ id: "3" }, { id: "2", summary: "About two." }, { id: "9" }, { id: "1" }],
    found,
  );
  assertEquals(
    shows.map((s) => [s.id, s.name, s.blurb]),
    [["itunes:2", "Two", "About two."], ["itunes:1", "One", undefined]],
  );
});

Deno.test("chartCountry is the region of the device's language", () => {
  assertEquals(chartCountry("en-GB"), "gb");
  assertEquals(chartCountry("zh-Hant-TW"), "tw");
  assertEquals(chartCountry("pt_BR"), "br");
  assertEquals(chartCountry("en"), "us");
  assertEquals(chartCountry(undefined), "us");
});
