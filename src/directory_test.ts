import { assert, assertEquals } from "@std/assert";
import { fromItunes, placeholderArt, searchPodcasts } from "./directory.ts";

const RADIOLAB = {
  collectionId: 152249110,
  collectionName: "Radiolab",
  artistName: "WNYC Studios",
  feedUrl: "https://feeds.simplecast.com/EmVW7VGp",
  artworkUrl100: "https://example.com/100.jpg",
  artworkUrl600: "https://example.com/600.jpg",
  primaryGenreName: "Science",
};

Deno.test("fromItunes maps a podcast result to a Show", () => {
  const show = fromItunes(RADIOLAB)!;
  assertEquals(show.id, "itunes:152249110");
  assertEquals(show.name, "Radiolab");
  assertEquals(show.category, "Science");
  assertEquals(show.author, "WNYC Studios");
  assertEquals(show.feedUrl, RADIOLAB.feedUrl);
  assertEquals(show.artworkUrl, RADIOLAB.artworkUrl600);
  assertEquals(show.artworkUrlSmall, RADIOLAB.artworkUrl100);
  assertEquals(show.art.mono, "R");
});

Deno.test("fromItunes skips results without a feed", () => {
  assertEquals(fromItunes({ ...RADIOLAB, feedUrl: undefined }), undefined);
});

Deno.test("placeholderArt monogram skips a leading 'The'", () => {
  assertEquals(placeholderArt("The Daily").mono, "D");
  assertEquals(placeholderArt("this american life").mono, "TA");
  assertEquals(placeholderArt("99% Invisible").mono, "9I");
  assertEquals(placeholderArt("Radiolab"), placeholderArt("Radiolab"));
});

Deno.test("searchPodcasts queries iTunes, drops feedless results, caches", async () => {
  const realFetch = globalThis.fetch;
  const urls: string[] = [];
  globalThis.fetch = (input: string | URL | Request) => {
    urls.push(String(input));
    const results = [RADIOLAB, {
      ...RADIOLAB,
      collectionId: 1,
      feedUrl: undefined,
    }];
    return Promise.resolve(Response.json({ resultCount: 2, results }));
  };
  try {
    const shows = await searchPodcasts("  Radio Lab ");
    assertEquals(shows.map((s) => s.id), ["itunes:152249110"]);
    const url = new URL(urls[0]);
    assertEquals(url.searchParams.get("term"), "radio lab");
    assertEquals(url.searchParams.get("media"), "podcast");
    await searchPodcasts("radio lab");
    assertEquals(urls.length, 1);
    assert((await searchPodcasts(" ")).length === 0);
  } finally {
    globalThis.fetch = realFetch;
  }
});
